import { z } from "zod";

const mensajePorcentaje = "Ingresá un número entero entre 1 y 100, sin decimales";
export const hitoEdicionSchema = z.object({
    id: z.uuid().optional(),
    descripcion: z.string().trim().min(3, "La descripción debe tener al menos 3 caracteres"),
    porcentajeConcrecion: z.number({ error: mensajePorcentaje }).int(mensajePorcentaje).min(1, mensajePorcentaje).max(100, mensajePorcentaje),
}).strict();

export const actualizarHitosSchema = z.object({
    versionHitos: z.number().int().nonnegative(),
    hitos: z.array(hitoEdicionSchema),
}).strict();

export const hitosParamsSchema = z.object({ proyectoId: z.uuid() }).strict();
