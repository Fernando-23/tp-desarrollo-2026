import mongoose from "mongoose";

const schema = new mongoose.Schema({
  colectivoId: { type: String, required: true, index: true },
  webhookId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  evento: { type: String, required: true },
  entregaId: { type: String, required: true, unique: true },
  mensaje: { type: mongoose.Schema.Types.Mixed, required: true },
  estado: {
    type: String,
    enum: ["PENDIENTE", "EXITOSA", "FALLIDA"],
    default: "PENDIENTE"
  },
  intentos: { type: Number, default: 0 },
  proximoIntento: { type: Date, default: Date.now, index: true },
  bloqueadaHasta: { type: Date, default: null },
  procesadorId: { type: String, default: null },
  ultimoCodigoHttp: Number,
  ultimoError: String,
  ultimaFechaIntento: Date,
  completadaEn: Date
}, { timestamps: true, versionKey: false });

schema.index({ colectivoId: 1, webhookId: 1, createdAt: -1 });
schema.index({ estado: 1, proximoIntento: 1, bloqueadaHasta: 1 });

export const WebhookEntregaModel =
  mongoose.models.WebhookEntrega ||
  mongoose.model("WebhookEntrega", schema, "webhook_entregas");
