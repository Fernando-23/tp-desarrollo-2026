import mongoose from "mongoose";

const habilidadSchema = new mongoose.Schema(
  {
    _id: {
        type: String },
    titulo: {
        type: String,
        required: true,
        trim: true },
    codigo: {
        type: String,
        required: true,
        unique: true },
    descripcion: {
        type: String,
        required: true,
        trim: true },
  },
  { 
    versionKey: false
}
);

export const HabilidadModel = mongoose.model("Habilidad", habilidadSchema,"habilidades");