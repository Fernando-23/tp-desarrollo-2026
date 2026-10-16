import { z } from "zod";

export const busquedaProyectosSchema = z.object({
    colaboradorId: z.uuid(),
}).strict();