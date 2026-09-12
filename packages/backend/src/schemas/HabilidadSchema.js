import { z } from "zod";

export const crearHabilidadSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, "El título es obligatorio"),

  descripcion: z
    .string()
    .trim()
    .min(1, "La descripción es obligatoria")
}).strict();