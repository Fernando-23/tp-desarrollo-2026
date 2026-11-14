import { randomUUID } from "node:crypto";
import { WebhookEntregaModel } from "../models/WebhookEntregaModel.js";

export class WebhookEntregaWorker {
  constructor(webhookService, opciones = {}) {
    this.webhookService = webhookService;
    this.model = opciones.model ?? WebhookEntregaModel;
    this.intervaloMs = opciones.intervaloMs ?? 5000;
    this.leaseMs = opciones.leaseMs ?? 30000;
    this.procesadorId = randomUUID();
    this.timer = null;
    this.procesando = false;
  }

  iniciar() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.procesarPendientes().catch(error =>
        console.error("Error procesando entregas webhook:", error)
      );
    }, this.intervaloMs);
    this.timer.unref?.();
    void this.procesarPendientes().catch(error =>
      console.error("Error inicializando entregas webhook:", error)
    );
  }

  detener() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async procesarPendientes() {
    if (this.procesando) return;
    this.procesando = true;

    try {
      for (let i = 0; i < 20; i++) {
        const ahora = new Date();

        const entrega = await this.model.findOneAndUpdate(
          {
            estado: "PENDIENTE",
            intentos: { $lt: 3 },
            proximoIntento: { $lte: ahora },
            $or: [
              { bloqueadaHasta: null },
              { bloqueadaHasta: { $lte: ahora } }
            ]
          },
          {
            $set: {
              bloqueadaHasta: new Date(ahora.getTime() + this.leaseMs),
              procesadorId: this.procesadorId
            }
          },
          {
            sort: { proximoIntento: 1 },
            returnDocument: "after"
          }
        );

        if (!entrega) break;

        await this.procesarEntrega(entrega);
      }
    } finally {
      this.procesando = false;
    }
  }

  async procesarEntrega(entrega) {
    const filtro = {
      _id: entrega._id,
      procesadorId: this.procesadorId
    };

    try {
      const webhook = await this.webhookService.repository.buscarPorIdParaEnvio(
        String(entrega.webhookId),
        entrega.colectivoId
      );

      if (!webhook) {
        await this.model.updateOne(filtro, {
          $set: {
            estado: "FALLIDA",
            ultimoError: "Webhook eliminado o desactivado",
            completadaEn: new Date(),
            bloqueadaHasta: null,
            procesadorId: null
          }
        });
        return;
      }

      const resultado = await this.webhookService.enviarWebhook(
        webhook,
        entrega.mensaje,
        entrega.entregaId
      );

      const intentos = entrega.intentos + 1;
      const exitoso = resultado.exitoso;
      const agotado = intentos >= 3;

      const demora = intentos === 1 ? 30000 : 120000;

      await this.model.updateOne(filtro, {
        $set: {
          estado: exitoso ? "EXITOSA" : agotado ? "FALLIDA" : "PENDIENTE",
          intentos,
          ultimoCodigoHttp: resultado.codigoHttp ?? null,
          ultimoError: resultado.error,
          ultimaFechaIntento: new Date(),
          proximoIntento: exitoso || agotado
            ? null
            : new Date(Date.now() + demora),
          completadaEn: exitoso || agotado ? new Date() : null,
          bloqueadaHasta: null,
          procesadorId: null
        }
      });
    } catch (error) {
      // Los fallos internos también consumen un intento: evita reintentos infinitos.
      // Si la base de datos no responde, el lease expira y otro ciclo puede recuperar
      // la entrega; no se puede garantizar el contador hasta recuperar MongoDB.
      const intentos = entrega.intentos + 1;
      const agotado = intentos >= 3;
      try {
        await this.model.updateOne(filtro, {
          $set: {
            estado: agotado ? "FALLIDA" : "PENDIENTE",
            intentos,
            bloqueadaHasta: null,
            procesadorId: null,
            proximoIntento: agotado ? null : new Date(Date.now() + (intentos === 1 ? 30000 : 120000)),
            completadaEn: agotado ? new Date() : null,
            ultimaFechaIntento: new Date(),
            ultimoError: error?.message ?? "Error interno de entrega"
          }
        });
      } catch (persistenciaError) {
        console.error("No se pudo guardar el fallo del webhook:", persistenciaError);
      }
      console.error("Error en entrega webhook:", error);
    }
  }
}
