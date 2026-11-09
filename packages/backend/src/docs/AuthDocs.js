import { registry } from "../config/swagger.js";
import { NOMBRE_COOKIE_AUTH } from "../config/auth.js";
import { loginSchema, registroSchema, sesionResponseSchema } from "../schemas/AuthSchema.js";

export const cookieAuth = registry.registerComponent("securitySchemes", "cookieAuth", {
    type: "apiKey",
    in: "cookie",
    name: NOMBRE_COOKIE_AUTH,
    description: "JWT emitido por /api/auth/login, guardado en una cookie httpOnly.",
});

const loginDoc = registry.register("Login", loginSchema);
const registroDoc = registry.register("Registro", registroSchema);
const sesionDoc = registry.register("Sesion", sesionResponseSchema);
const json = schema => ({ "application/json": { schema } });
const setCookie = { "Set-Cookie": { description: `${NOMBRE_COOKIE_AUTH}=<JWT>; HttpOnly; SameSite=Lax`, schema: { type: "string" } } };

registry.registerPath({
    method: "post",
    path: "/api/auth/registro",
    tags: ["Auth"],
    summary: "Registra credenciales para un colectivo o persona existente e inicia sesión",
    request: { body: { content: json(registroDoc) } },
    responses: {
        201: { description: "Usuario creado; la cookie de sesión queda guardada", headers: setCookie, content: json(sesionDoc) },
        400: { description: "Datos inválidos" },
        404: { description: "El colectivo o la persona no existe" },
        409: { description: "El email o el actor ya tienen usuario" },
    },
});

registry.registerPath({
    method: "post",
    path: "/api/auth/login",
    tags: ["Auth"],
    summary: "Inicia sesión y guarda el JWT en una cookie httpOnly",
    request: { body: { content: json(loginDoc) } },
    responses: {
        200: { description: "Sesión iniciada", headers: setCookie, content: json(sesionDoc) },
        400: { description: "Datos inválidos" },
        401: { description: "Email o contraseña incorrectos" },
    },
});

registry.registerPath({
    method: "post",
    path: "/api/auth/logout",
    tags: ["Auth"],
    summary: "Cierra la sesión borrando la cookie",
    responses: { 204: { description: "Cookie eliminada" } },
});

registry.registerPath({
    method: "get",
    path: "/api/auth/sesion",
    tags: ["Auth"],
    summary: "Devuelve el usuario de la sesión actual",
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        200: { description: "Sesión vigente", content: json(sesionDoc) },
        401: { description: "Sin sesión, o el token es inválido o expiró" },
    },
});
