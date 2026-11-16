import { registry } from "../config/swagger.js";
import { NOMBRE_COOKIE_AUTH } from "../config/auth.js";
import { loginSchema, registroSchema, restablecimientoSchema, sesionResponseSchema, solicitudRecuperacionSchema } from "../schemas/AuthSchema.js";

export const cookieAuth = registry.registerComponent("securitySchemes", "cookieAuth", {
    type: "apiKey",
    in: "cookie",
    name: NOMBRE_COOKIE_AUTH,
    description: "JWT emitido por /api/auth/login, guardado en una cookie httpOnly.",
});

const loginDoc = registry.register("Login", loginSchema);
const registroDoc = registry.register("Registro", registroSchema);
const sesionDoc = registry.register("Sesion", sesionResponseSchema);
const solicitudRecuperacionDoc = registry.register("SolicitudRecuperacion", solicitudRecuperacionSchema);
const restablecimientoDoc = registry.register("Restablecimiento", restablecimientoSchema);
const json = schema => ({ "application/json": { schema } });
const setCookie = { "Set-Cookie": { description: `${NOMBRE_COOKIE_AUTH}=<JWT>; HttpOnly; SameSite=Lax`, schema: { type: "string" } } };

registry.registerPath({
    method: "post",
    path: "/api/auth/registro",
    tags: ["Auth"],
    summary: "Crea un colectivo o una persona colaboradora junto con su usuario e inicia sesión",
    description: "Según el rol, el body lleva `colectivo` o `persona` con los mismos datos que el alta de cada uno. "
        + "El id del actor lo genera el servidor: no se puede registrar un usuario para un actor existente.",
    request: { body: { content: json(registroDoc) } },
    responses: {
        201: { description: "Actor y usuario creados; la cookie de sesión queda guardada", headers: setCookie, content: json(sesionDoc) },
        400: { description: "Datos inválidos" },
        404: { description: "No existe el tipo de colectivo, el país, la provincia o alguna habilidad indicada" },
        409: { description: "Ya existe un usuario con ese email" },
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
    summary: "Cierra la sesión",
    responses: { 204: { description: "Sesión cerrada" } },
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

registry.registerPath({
    method: "post",
    path: "/api/auth/recuperacion",
    tags: ["Auth"],
    summary: "Pide un enlace para restablecer la contraseña",
    description: "Si el email tiene una cuenta, envía por email un enlace de un solo uso que vence a los 10 minutos. "
        + "Responde siempre 202 con el mismo mensaje, exista o no la cuenta, para no revelar qué emails están registrados. "
        + "Un pedido nuevo invalida el enlace anterior; entre dos pedidos de la misma cuenta debe pasar al menos un minuto.",
    request: { body: { content: json(solicitudRecuperacionDoc) } },
    responses: {
        202: { description: "Pedido recibido" },
        400: { description: "Email inválido" },
    },
});

registry.registerPath({
    method: "post",
    path: "/api/auth/restablecer",
    tags: ["Auth"],
    summary: "Cambia la contraseña con el token del enlace e inicia sesión",
    request: { body: { content: json(restablecimientoDoc) } },
    responses: {
        200: { description: "Contraseña actualizada; la cookie de sesión queda guardada", headers: setCookie, content: json(sesionDoc) },
        400: { description: "Datos inválidos, o el enlace venció o ya fue usado" },
    },
});
