import mongoose from "mongoose";

const colectivoSchema = new mongoose.Schema(
  {
    _id: { 
        type: String 
    },
    nombre: { 
        type: String, 
        required: true,
        trim: true,
    },
    descripcion: { 
        type: String,
        required: true,
        trim: true,
    },
    tipo: { 
        type: String,
        required: true,
        trim: true,
    },
    pais: { 
        type: String,
        default: null,
        trim: true 
    },
    provincia: { 
        type: String,
        default: null,
        trim:true
    },
    
    ciudad: { 
        type: String,
        default: null,
        trim: true
    },

  },{
    timestamps:true,
    versionKey:false
  }
);

colectivoSchema.virtual("proyectos", {
    ref: "Proyecto",          
    localField: "_id",        
    foreignField: "colectivoId", 
});

export const ColectivoModel = mongoose.model("Colectivo", colectivoSchema);