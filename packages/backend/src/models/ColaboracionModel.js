import mongoose from "mongoose";

const colaboracionSchema = new mongoose.Schema(
  {
    _id: { type: String },
    personaId: { type: String, required: true, index: true },
    proyectoId: { type: String, required: true, index: true },
    fechaInscripcion: { type: Date, required: true },
    esAnonima: { type: Boolean, required: true, default: false },
  },
  { versionKey: false }
);

export const ColaboracionModel = mongoose.model("Colaboracion", colaboracionSchema, "colaboraciones");