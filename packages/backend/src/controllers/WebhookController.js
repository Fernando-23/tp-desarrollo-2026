// TODO(INTEGRACION): probar endpoints reales con JWT, permisos por colectivo y manejo de errores del TP.
import { ZodError } from "zod";
import { parametrosWebhookSchema } from "../schemas/WebhookSchema.js";

// Respuestas explícitas para evitar depender de los errores globales del TP.
export class WebhookController {
  constructor(service) { this.service = service; }
  manejarError(error, res) {
    if (error instanceof ZodError) return res.status(400).json({ error: "Datos inválidos", detalles: error.issues });
    if (error instanceof TypeError || error.message?.startsWith("Destino de webhook")) return res.status(400).json({ error: error.message });
    console.error("Error en webhooks:", error);
    return res.status(500).json({ error: "Error interno" });
  }
  async crear(req, res) {
    try {
      const { colectivoId } = parametrosWebhookSchema.parse(req.params);
      const creado = await this.service.crear(colectivoId, req.body);
      return res.status(201).json(creado);
    } catch (error) { return this.manejarError(error, res); }
  }
  async listar(req, res) {
    try {
      const { colectivoId } = parametrosWebhookSchema.parse(req.params);
      return res.json(await this.service.listar(colectivoId));
    } catch (error) { return this.manejarError(error, res); }
  }
  async obtener(req, res) {
    try {
      const { colectivoId, webhookId } = parametrosWebhookSchema.parse(req.params);
      const webhook = await this.service.obtener(webhookId, colectivoId);
      return webhook ? res.json(webhook) : res.status(404).json({ error: "Webhook no encontrado" });
    } catch (error) { return this.manejarError(error, res); }
  }
  async actualizar(req, res) {
    try {
      const { colectivoId, webhookId } = parametrosWebhookSchema.parse(req.params);
      const webhook = await this.service.actualizar(webhookId, colectivoId, req.body);
      return webhook ? res.json(webhook) : res.status(404).json({ error: "Webhook no encontrado" });
    } catch (error) { return this.manejarError(error, res); }
  }
  async entregas(req, res) {
    try {
      const { colectivoId, webhookId } = parametrosWebhookSchema.parse(req.params);
      const entregas = await this.service.listarEntregas(colectivoId, webhookId);
      return entregas === null
        ? res.status(404).json({ error: "Webhook no encontrado" })
        : res.json(entregas);
    } catch (error) { return this.manejarError(error, res); }
  }

  async reintentar(req, res) {
    try {
      const { colectivoId, webhookId } = parametrosWebhookSchema.parse(req.params);
      const { entregaId } = req.params;
      const resultado = await this.service.reintentarEntrega(colectivoId, webhookId, entregaId);
      return resultado === null
        ? res.status(404).json({ error: "Entrega no encontrada" })
        : res.json(resultado);
    } catch (error) { return this.manejarError(error, res); }
  }

  async eliminar(req, res) {
    try {
      const { colectivoId, webhookId } = parametrosWebhookSchema.parse(req.params);
      const webhook = await this.service.eliminar(webhookId, colectivoId);
      return webhook ? res.status(204).send() : res.status(404).json({ error: "Webhook no encontrado" });
    } catch (error) { return this.manejarError(error, res); }
  }
}
