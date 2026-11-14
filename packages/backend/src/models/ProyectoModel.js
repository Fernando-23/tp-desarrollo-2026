import mongoose from "mongoose";

const hitoSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    fecha: { type: Date, required: true },
    porcentajeConcrecion: { type: Number, required: true },
    descripcion: { type: String, required: true },
  },
  { versionKey: false }
);

const perfilSchema = new mongoose.Schema(
  {
    busquedaAbierta: { type: Boolean, default: true },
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
    limiteColaboraciones: {
        type: Number,
        default: null,
        min: 1,
        validate: {
            validator: valor => valor === null || Number.isInteger(valor),
            message: "El límite de colaboraciones debe ser un entero positivo o null",
        } },
    modalidadesColaboracion: [{ type: String }],
    habilidadesRequeridas: [{ type: String }],   
    habilidadesOpcionales: [{ type: String }], 
  },
  { versionKey: false }
);

const proyectoSchema = new mongoose.Schema(
  {
    versionHitos: { type: Number, default: 0, min: 0, validate: Number.isInteger },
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
    busquedaAbierta: {
        type: Boolean,
        required: true },
    busquedaAbiertaHasta: {
        type: Date,
        default: null },
    enlaceSistemaEnFuncionamiento: { 
        type: String,
        default: null,
        trim: true },
    enlaceCodigoFuente: { 
        type: String,
        default: null,
        trim: true },
    colectivoId: { type: String,
        required: true,
        ref: "Colectivo",
        index: true },
    perfiles: [perfilSchema],
    hitos: [hitoSchema],
  },
  { versionKey: false }
);

export const ProyectoModel = mongoose.model("Proyecto", proyectoSchema);
