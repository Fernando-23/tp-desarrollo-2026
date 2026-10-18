import mongoose from "mongoose";

const paisSchema = new mongoose.Schema(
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

export const PaisModel = mongoose.model("Pais", paisSchema, "paises");