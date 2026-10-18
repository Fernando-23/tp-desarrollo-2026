import { z } from "zod";

export const busquedaProyectoSchema = z.object({
    colaboradorId: z.uuid(),
}).strict();