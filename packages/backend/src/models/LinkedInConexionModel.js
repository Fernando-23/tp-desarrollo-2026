import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: { type: String, required: true }, // id de la persona colaboradora
  miembroId: { type: String, required: true },
  tokenCifrado: { type: String, required: true, select: false },
  venceEl: { type: Date, required: true },
}, { timestamps: true, versionKey: false });

export const LinkedInConexionModel = mongoose.model("LinkedInConexion", schema, "linkedin_conexiones");
