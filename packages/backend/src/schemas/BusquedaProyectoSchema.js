import { z } from "zod";

export const busquedaProyectoSchema = z.object({
    colaboradorId: z.uuid(),
    q: z.string().trim().optional(),
}).strict();


export const busquedaProyectoInputSchema = z.object({
  q: z.string().trim(),
}).strict();

export const busquedaProyectosColectivoSchema = busquedaProyectoInputSchema.partial();
