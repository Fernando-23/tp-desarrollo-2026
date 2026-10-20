import mongoose from "mongoose";

const cuentaSchema = new mongoose.Schema(
  { nombreUsuario: { type: String, required: true }, tipo: { type: String, required: true } },
  { _id: false }
);

const medioContactoSchema = new mongoose.Schema(
  { _id: { type: String }, tipo: { type: String, required: true }, valor: { type: String, required: true } },
  { versionKey: false }
);

const colaboradorSchema = new mongoose.Schema(
  {
    _id: { type: String },
    nombreFantasia: { type: String, default: null, trim: true },
    nombre: { type: String, default: null, trim: true },
    apellido: { type: String, default: null, trim: true },
    pronombres: [{ type: String }],
    presentacion: { type: String, default: null },
    aceptaMensajeriaInterna: { type: Boolean, default: false },
    cuentas: [cuentaSchema],
    mediosDeContacto: [medioContactoSchema],
    habilidades: [{ type: String, index: true }], // códigos, igual que en perfiles
  },
  { versionKey: false, timestamps: true }
);

export const ColaboradorModel = mongoose.model("Colaborador", colaboradorSchema, "colaboradores");