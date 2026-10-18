import mongoose from "mongoose";
import { TipoMedioContacto } from "../domain/enums/TipoMedioContacto.js";

const medioUtilizadoSchema = new mongoose.Schema(
    {
        _id: { type: String, required: true },
        tipo: { type: String, required: true, enum: Object.values(TipoMedioContacto) },
        valor: { type: String, required: true },
    },
    { versionKey: false }
);

const notificacionSchema = new mongoose.Schema(
    {
        _id: { type: String, required: true },
        fecha: { type: Date, required: true },
        contenido: { type: String, required: true, trim: true },
        colectivoId: { type: String, required: true, ref: "Colectivo" },
        personaColaboradoraId: { type: String, required: true, ref: "Colaborador" },
        proyectoId: { type: String, required: true, ref: "Proyecto" },
        // El perfil se identifica dentro del proyecto, sin colección propia.
        perfilId: { type: String, required: true },
        mediosExternosUtilizados: [medioUtilizadoSchema],
    },
    { versionKey: false }
);

notificacionSchema.index({ colectivoId: 1, fecha: -1 });
notificacionSchema.index({ personaColaboradoraId: 1, fecha: -1 });

export const NotificacionModel = mongoose.model("Notificacion", notificacionSchema, "notificaciones");
