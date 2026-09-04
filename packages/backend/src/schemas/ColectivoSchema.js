import {z} from "zod";

export const ColectivoSchema = z.object({
    nombre: z.string(),
    descripcion: z.string(),
    pais: z.string().optional(),
    provincia: z.string().optional(),
    ciudad: z.string().optional(),
    tipo: z.string()
}).strict();
