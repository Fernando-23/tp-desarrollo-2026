import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { RolUsuario } from "../domain/enums/RolUsuario.js";

extendZodWithOpenApi(z);

// Primero normaliza (espacios y mayúsculas) y después valida el formato.
const emailSchema = z.string().trim().toLowerCase()
    .pipe(z.email("El email no es válido"))
    .openapi({ type: "string", format: "email", example: "colectivo@ejemplo.org" });

export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, "La contraseña es obligatoria").openapi({ example: "una-clave-segura" }),
}).strict();

export const registroSchema = z.object({
    email: emailSchema,
    // Tope de 72: bcrypt ignora los bytes siguientes.
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(72).openapi({ example: "una-clave-segura" }),
    rol: z.enum(Object.values(RolUsuario)).openapi({ example: RolUsuario.COLECTIVO }),
    actorId: z.uuid("El actorId debe ser un UUID").openapi({ description: "ID del colectivo o persona colaboradora existente" }),
}).strict();

export const sesionResponseSchema = z.object({
    id: z.uuid(),
    email: z.email(),
    rol: z.enum(Object.values(RolUsuario)),
    actorId: z.uuid(),
});
