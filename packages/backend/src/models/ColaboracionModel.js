import mongoose from "mongoose";

const colaboracionSchema = new mongoose.Schema(
  {
    _id: { type: String },
    personaColaboradoraId: { type: String, required: true, index: true, ref: "Colaborador" },
    proyectoId: { type: String, required: true, index: true, ref: "Proyecto" },
    fechaInscripcion: { type: Date, required: true },
    esAnonima: { type: Boolean, required: true, default: false },
  },
  { versionKey: false }
);

export const ColaboracionModel = mongoose.model("Colaboracion", colaboracionSchema, "colaboraciones");
