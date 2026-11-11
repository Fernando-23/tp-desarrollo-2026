import mongoose from "mongoose";
import { RolUsuario } from "../domain/enums/RolUsuario.js";

const usuarioSchema = new mongoose.Schema(
  {
    _id: { type: String },
    email: { type: String, 
      required: true, 
      unique: true, 
      lowercase: true, 
      trim: true 
    },
    passwordHash: { 
      type: String, 
      required: true 
    },
    rol: { 
      type: String, 
      required: true, 
      enum: Object.values(RolUsuario) },
    // Un colectivo o persona tiene a lo sumo un usuario.
    actorId: { 
      type: String, 
      required: true, 
      unique: true },
  },
  { versionKey: false, timestamps: true }
);

export const UsuarioModel = mongoose.model("Usuario", usuarioSchema, "usuarios");
