import z from "zod";

export const busquedaColaboradorInputSchema = z.object({
  q: z.string().trim().optional(),
  h: z.string().trim().optional(),
}).strict();
