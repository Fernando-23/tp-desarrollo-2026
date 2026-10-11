import { z } from "zod";

export const BusquedaProyectosSchema = z.object({
    colaboradorId: z.uuid(),
}).strict();