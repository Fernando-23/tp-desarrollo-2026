import { WebhookEntregaWorker } from "./WebhookEntregaWorker.js";
import { WebhookEntregaModel } from "../models/WebhookEntregaModel.js";
import {
  generarSecreto, cifrarSecreto, descifrarSecreto,
  firmarMensaje, randomUUID
} from "./WebhookCrypto.js";
// TODO(INTEGRACION): invocar notificarEvento tras confirmar postulacion.creada y colaboracion.aceptada en PostulacionService.
// TODO(INTEGRACION): invocar notificarEvento tras confirmar proyecto.cerrado en ProyectoService.
// TODO(PRODUCCION): decidir entrega asincrona/cola y reintentos para no demorar operaciones de dominio.
// TODO(SEGURIDAD): revisar resolucion DNS/IP y controles anti-SSRF antes de habilitar destinos configurables.
import { WebhookRepository } from "../repositories/WebhookRepository.js";
import { EVENTOS_WEBHOOK } from "../models/WebhookModel.js";
import { crearWebhookSchema, actualizarWebhookSchema } from "../schemas/WebhookSchema.js";

export class WebhookService {
  constructor(repository = new WebhookRepository(), httpClient = fetch, opciones = {}) {
    this.repository = repository;
    this.httpClient = httpClient;
    this.allowedHosts = opciones.allowedHosts ?? (process.env.WEBHOOK_ALLOWED_HOSTS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
    this.timeoutMs = opciones.timeoutMs ?? 5000;
    this.worker = new WebhookEntregaWorker(this);
  }

  validarDestino(url) {
    const destino = new URL(url);
    const host = destino.hostname.toLowerCase().replace(/\.$/, "");
    // Política conservadora: solo destinos HTTPS autorizados explícitamente por el administrador.
    // Sin allowlist no hay envíos externos; nunca aceptar hosts arbitrarios proporcionados por usuarios.
    if (destino.protocol !== "https:" || destino.username || destino.password || destino.hash || destino.port && destino.port !== "443") {
      throw new Error("Destino de webhook no permitido: se requiere HTTPS estándar");
    }
    if (!this.allowedHosts.includes(host)) throw new Error("Destino de webhook no autorizado en WEBHOOK_ALLOWED_HOSTS");
    return destino;
  }

  async crear(colectivoId, datos) {
    const validados = crearWebhookSchema.parse(datos);
    this.validarDestino(validados.url);
    const secreto = generarSecreto();
    const creado = await this.repository.crear({
      ...validados,
      colectivoId,
      secretoCifrado: cifrarSecreto(secreto)
    });
    const respuesta = creado.toObject ? creado.toObject() : { ...creado };
    delete respuesta.secretoCifrado;
    return { ...respuesta, secreto };
  }
  async listar(colectivoId) { return this.repository.buscarPorColectivo(colectivoId); }
  async obtener(id, colectivoId) { return this.repository.buscarPorId(id, colectivoId); }
  async actualizar(id, colectivoId, datos) {
    const cambios = actualizarWebhookSchema.parse(datos);
    if (cambios.url) this.validarDestino(cambios.url);
    return this.repository.actualizar(id, colectivoId, cambios);
  }
  async eliminar(id, colectivoId) { return this.repository.eliminar(id, colectivoId); }

  async listarEntregas(colectivoId, webhookId) {
    const webhook = await this.obtener(webhookId, colectivoId);
    if (!webhook) return null;
    return WebhookEntregaModel.find({ colectivoId, webhookId })
      .select("-mensaje")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
  }

  async reintentarEntrega(colectivoId, webhookId, entregaId) {
    const destino = await this.repository.buscarPorIdParaEnvio(webhookId, colectivoId);
    if (!destino) return null;

    const entrega = await WebhookEntregaModel.findOneAndUpdate(
      {
        colectivoId,
        webhookId,
        entregaId,
        estado: "FALLIDA"
      },
      {
        $set: { estado: "PENDIENTE" }
      },
      { new: true }
    );

    if (!entrega) return null;

    const resultado = await this.enviarWebhook(
      destino,
      entrega.mensaje,
      entregaId
    );

    await WebhookEntregaModel.updateOne(
      { _id: entrega._id },
      {
        $set: {
          estado: resultado.exitoso ? "EXITOSA" : "FALLIDA",
          ultimoCodigoHttp: resultado.codigoHttp ?? null,
          ultimoError: resultado.error,
          ultimaFechaIntento: new Date(),
          completadaEn: new Date()
        },
        $inc: { intentos: 1 }
      }
    );

    return resultado;
  }

  async enviarWebhook(webhook, mensaje, entregaId = randomUUID()) {
    try {
      this.validarDestino(webhook.url);
      const cuerpo = JSON.stringify(mensaje);
      const headers = {
        "Content-Type": "application/json",
        "X-Webhook-Delivery": entregaId
      };

      if (webhook.secretoCifrado) {
        const secreto = descifrarSecreto(webhook.secretoCifrado);
        headers["X-Webhook-Signature"] = firmarMensaje(secreto, cuerpo);
      }

      const respuesta = await this.httpClient(webhook.url, {
        method: "POST",
        headers,
        body: cuerpo,
        redirect: "error",
        signal: AbortSignal.timeout(this.timeoutMs)
      });

      return respuesta.ok
        ? { exitoso: true, error: null, codigoHttp: respuesta.status }
        : { exitoso: false, error: `HTTP ${respuesta.status}`, codigoHttp: respuesta.status };
    } catch (error) {
      return { exitoso: false, error: error?.message ?? "Error desconocido" };
    }
  }

  async notificarEvento(colectivoId, evento, datos = {}) {
    if (!EVENTOS_WEBHOOK.includes(evento)) {
      throw new Error("Evento de webhook desconocido");
    }

    let webhooks;
    try {
      webhooks = await this.repository.buscarSuscritos(colectivoId, evento);
    } catch (error) {
      return [{
        webhookId: null,
        exitoso: false,
        error: `Consulta fallida: ${error.message}`
      }];
    }

    const mensaje = {
      evento,
      colectivoId: String(colectivoId),
      fecha: new Date().toISOString(),
      datos
    };

    const resultados = await Promise.allSettled(webhooks.map(async webhook => {
      const entregaId = randomUUID();

      await WebhookEntregaModel.create({
        colectivoId,
        webhookId: webhook._id,
        evento,
        entregaId,
        mensaje,
        estado: "PENDIENTE",
        proximoIntento: new Date()
      });

      return {
        webhookId: String(webhook._id),
        entregaId,
        encolado: true
      };
    }));

    void this.worker.procesarPendientes().catch(error =>
      console.error("Error iniciando entrega webhook:", error)
    );

    return resultados.map((resultado, i) =>
      resultado.status === "fulfilled"
        ? resultado.value
        : {
            webhookId: String(webhooks[i]._id),
            encolado: false,
            error: resultado.reason?.message ?? "Error inesperado"
          }
    );
  }
}
