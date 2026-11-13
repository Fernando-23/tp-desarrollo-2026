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
    return this.repository.crear({ ...validados, colectivoId });
  }
  async listar(colectivoId) { return this.repository.buscarPorColectivo(colectivoId); }
  async obtener(id, colectivoId) { return this.repository.buscarPorId(id, colectivoId); }
  async actualizar(id, colectivoId, datos) {
    const cambios = actualizarWebhookSchema.parse(datos);
    if (cambios.url) this.validarDestino(cambios.url);
    return this.repository.actualizar(id, colectivoId, cambios);
  }
  async eliminar(id, colectivoId) { return this.repository.eliminar(id, colectivoId); }

  async enviarWebhook(webhook, mensaje) {
    try {
      this.validarDestino(webhook.url);
      const respuesta = await this.httpClient(webhook.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mensaje),
        redirect: "error",
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return respuesta.ok ? { exitoso: true, error: null } : { exitoso: false, error: `HTTP ${respuesta.status}` };
    } catch (error) {
      return { exitoso: false, error: error?.message ?? "Error desconocido" };
    }
  }

  async notificarEvento(colectivoId, evento, datos = {}) {
    if (!EVENTOS_WEBHOOK.includes(evento)) throw new Error("Evento de webhook desconocido");
    // El consumidor debe invocar esta función DESPUÉS de confirmar la operación de dominio.
    // No enviar datos personales o secretos en `datos`.
    let webhooks;
    try { webhooks = await this.repository.buscarSuscritos(colectivoId, evento); }
    catch (error) { return [{ webhookId: null, exitoso: false, error: `Consulta fallida: ${error.message}` }]; }
    const mensaje = { evento, colectivoId: String(colectivoId), fecha: new Date().toISOString(), datos };
    const resultados = await Promise.allSettled(webhooks.map((webhook) => this.enviarWebhook(webhook, mensaje)));
    return resultados.map((resultado, i) => ({
      webhookId: String(webhooks[i]._id),
      ...(resultado.status === "fulfilled" ? resultado.value : { exitoso: false, error: resultado.reason?.message ?? "Error inesperado" }),
    }));
  }
}
