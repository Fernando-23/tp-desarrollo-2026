import mongoose from "mongoose";

const tipoColectivoSchema = new mongoose.Schema(
    {
        nombre: { 
            type: String, 
            required: true, 
            unique: true },
    },
    { versionKey: false }
);

export const TipoColectivoModel = mongoose.model("TipoColectivo", tipoColectivoSchema, "tipos_colectivo");