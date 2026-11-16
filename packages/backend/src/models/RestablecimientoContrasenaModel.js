import mongoose from "mongoose";


const restablecimientoSchema = new mongoose.Schema(
  {
    _id: { type: String },
    // Un pedido vigente por usuario. Si hay uno nuevo reemplaza al anterior.
    usuarioId: { type: String, required: true, unique: true },
    creadoEn: { type: Date, required: true },
    // Mongo borra el documento cuando vence (con hasta ~60 s de demora, por eso el servicio también compara la fecha).
    venceEn: { type: Date, required: true, expires: 0 },
  },
  { versionKey: false }
);

export const RestablecimientoContrasenaModel = mongoose.model(
  "RestablecimientoContrasena", restablecimientoSchema, "restablecimientos_contrasena");
