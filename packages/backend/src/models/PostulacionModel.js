import mongoose from "mongoose";
import { EstadoPostulacion } from "../domain/enums/EstadoPostulacion.js";
import { OrigenBaja } from "../domain/enums/OrigenBaja.js";

const postulacionSchema = new mongoose.Schema(
    {
        _id: { type: String, required: true },
        personaColaboradoraId: { type: String, required: true, ref: "Colaborador" },
        proyectoId: { type: String, required: true, ref: "Proyecto" },
        // El perfil está embebido dentro del proyecto, sin colección propia.
        perfilId: { type: String, required: true },
        fechaPostulacion: { type: Date, required: true },
        fechaRevision: { type: Date, default: null },
        estado: { type: String, required: true, enum: Object.values(EstadoPostulacion) },
        esAnonima: { type: Boolean, required: true },
        fechaBaja: { type: Date, default: null },
        origenBaja: { type: String, enum: Object.values(OrigenBaja), default: null },
    },
    { versionKey: false }
);

postulacionSchema.index({ personaColaboradoraId: 1 });
postulacionSchema.index({ proyectoId: 1, perfilId: 1, estado: 1 });

export const PostulacionModel = mongoose.model("Postulacion", postulacionSchema, "postulaciones");
