import {z} from "zod";


export const ColectivoSchema = z.object({
    nombre: z.string().min(3),
    descripcion: z.string().min(10),
    pais: z.string().min(3).optional(),
    provincia: z.string().min(3).optional(),
    ciudad: z.string().min(3).optional(),
    tipo: z.string()
}).strict();
