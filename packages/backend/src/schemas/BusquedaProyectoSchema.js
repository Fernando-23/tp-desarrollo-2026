import { z } from "zod";

export const busquedaProyectoSchema = z.object({
    colaboradorId: z.uuid(),
}).strict();


export const busquedaProyectoInputSchema = z.object({
  q: z.string()
}).strict();