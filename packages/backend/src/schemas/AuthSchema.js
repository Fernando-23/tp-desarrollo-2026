import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { RolUsuario } from "../domain/enums/RolUsuario.js";
import { ColectivoSchema } from "./ColectivoSchema.js";
import { personaColaboradoraSchema } from "./ColaboradorSchema.js";

extendZodWithOpenApi(z);

// Primero normaliza (espacios y mayúsculas) y después valida el formato.
const emailSchema = z.string().trim().toLowerCase()
    .pipe(z.email("El email no es válido"))
    .openapi({ type: "string", format: "email", example: "colectivo@ejemplo.org" });

export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, "La contraseña es obligatoria").openapi({ example: "una-clave-segura" }),
}).strict();

// Tope de 72: bcrypt ignora los bytes siguientes.
const passwordNuevaSchema = z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(72)
    .openapi({ example: "una-clave-segura" });

const credencialesRegistro = {
    email: emailSchema,
    password: passwordNuevaSchema,
};

export const solicitudRecuperacionSchema = z.object({
    email: emailSchema,
}).strict();

export const restablecimientoSchema = z.object({
    token: z.string().trim().min(1, "Falta el token del enlace").max(200)
        .openapi({ description: "Token recibido en el enlace del email.", example: "f3Zq...base64url" }),
    password: passwordNuevaSchema,
}).strict();

// El registro crea el actor y el usuario juntos: no se recibe un actorId,
// así nadie puede quedarse con un colectivo o persona que ya existe.
export const registroColectivoSchema = z.object({
    ...credencialesRegistro,
    rol: z.literal(RolUsuario.COLECTIVO),
    colectivo: ColectivoSchema,
}).strict();

export const registroColaboradoraSchema = z.object({
    ...credencialesRegistro,
    rol: z.literal(RolUsuario.COLABORADORA),
    persona: personaColaboradoraSchema,
}).strict();

export const registroSchema = z.discriminatedUnion("rol", [registroColectivoSchema, registroColaboradoraSchema]);

export const sesionResponseSchema = z.object({
    id: z.uuid(),
    email: z.email(),
    rol: z.enum(Object.values(RolUsuario)),
    actorId: z.uuid(),
});
