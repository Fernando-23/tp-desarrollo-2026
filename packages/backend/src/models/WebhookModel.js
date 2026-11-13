// TODO(INTEGRACION): verificar que colectivoId coincida con el tipo de ID de Colectivo en la rama integrada.
import mongoose from "mongoose";

export const EVENTOS_WEBHOOK = Object.freeze([
  "postulacion.creada",
  "colaboracion.aceptada",
  "postulacion.rechazada",
  "proyecto.cerrado",
]);

const webhookSchema = new mongoose.Schema({
  colectivoId: { type: String, required: true, index: true, ref: "Colectivo" },
  nombre: { type: String, required: true, trim: true, maxlength: 100 },
  url: { type: String, required: true, trim: true },
  eventos: {
    type: [{ type: String, enum: EVENTOS_WEBHOOK }],
    validate: {
      validator: (value) => Array.isArray(value) && value.length > 0 && new Set(value).size === value.length,
      message: "Debe seleccionar eventos válidos sin repetir",
    },
  },
  activo: { type: Boolean, default: true },
  secretoCifrado: { type: String, select: false },
}, { timestamps: true, versionKey: false });

webhookSchema.index({ colectivoId: 1, activo: 1, eventos: 1 });
export const WebhookModel = mongoose.models.Webhook || mongoose.model("Webhook", webhookSchema, "webhooks");
