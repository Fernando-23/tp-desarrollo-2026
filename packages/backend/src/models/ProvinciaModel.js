import mongoose from "mongoose";

const provinciaSchema = new mongoose.Schema(
    {
        _id: { 
            type: String },
        nombre: { 
            type: String, 
            required: true, 
            unique: true },
    },
    { versionKey: false }
);

export const ProvinciaModel = mongoose.model("Provincia", provinciaSchema, "provincias");