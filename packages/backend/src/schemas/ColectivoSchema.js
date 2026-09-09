import {z} from "zod";

const NOMBRES_PROVINCIAS = [
    "Buenos Aires", "CABA", "Catamarca", "Chaco", "Chubut", "Córdoba",
    "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja",
    "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan",
    "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero",
    "Tierra del Fuego", "Tucumán",];

export const ColectivoSchema = z.object({
    nombre: z.string(),
    descripcion: z.string(),
    pais: z.literal("Argentina",{
        message: "El pais debe ser 'Argentina'"
    }).optional(),
    
    provincia: z.enum(NOMBRES_PROVINCIAS, {
        message: "La provincia no es válida"
    }).optional(),

    ciudad: z.string().optional(),
    tipo: z.string()
}).strict();
