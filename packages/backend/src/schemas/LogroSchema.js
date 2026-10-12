import { z } from "zod";

export const crearLogroSchema = z.object({
    descripcion: z.string().trim().min(3, "La descripción debe tener al menos 3 caracteres"),
    porcentajeConcrecion: z.number().int().min(0).max(100),
    fecha: z.coerce.date().optional()
}).strict();

export const actualizarLogroSchema = z.object({
    descripcion: z.string().trim().min(3).optional(),
    porcentajeConcrecion: z.number().int().min(0).max(100).optional(),
    fecha: z.coerce.date().optional()
}).strict().refine(
    datos => Object.keys(datos).length > 0,
    { message: "Debe indicar al menos un campo para actualizar" }
);

export const logroParamsSchema = z.object({
    id: z.string().min(1),
    logroId: z.string().min(1).optional()
});