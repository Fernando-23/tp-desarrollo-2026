import mongoose from "mongoose";

const perfilSchema = new mongoose.Schema(
  {
    _id: { 
        type: String },
    nombre: {
        type: String,
        required: true,
        trim: true },
    descripcion: {
        type: String,
        required: true,
        trim: true },
    unidadCompromiso: {
        type: String,
        required: true },
    cantidadHoras: { 
        type: Number,
        required: true },
    modalidadesColaboracion: [{ type: String }],
    habilidadesRequeridas: [{ type: String }],   
    habilidadesOpcionales: [{ type: String }], 
  },
  { versionKey: false }
);

const proyectoSchema = new mongoose.Schema(
  {
    _id: { 
        type: String },
    titulo: { 
        type: String,
        required: true,
        trim: true },
    descripcion: { 
        type: String,
        required: true,
        trim: true },
    estado: { 
        type: String,
        required: true },
    fechaAlta: { 
        type: Date,
        required: true },
    fechaLimite: { 
        type: Date, 
        required: true },
    fechaCierre: {
        type: Date,
        default: null },
    enlaceSistemaEnFuncionamiento: { 
        type: String,
        required: true,
        trim: true },
    enlaceCodigoFuente: { 
        type: String,
        required: true,
        trim: true },
    colectivoId: { type: String,
        required: true,
        ref: "Colectivo",
        index: true },
    perfiles: [perfilSchema],
  },
  { versionKey: false }
);

export const ProyectoModel = mongoose.model("Proyecto", proyectoSchema);