// Configuración de autenticación leída del entorno. Falla al arrancar si falta el secreto,
// para no levantar nunca un servidor que firme tokens con un valor por defecto.
export const NOMBRE_COOKIE_AUTH = "cav_token";

export function cargarConfiguracionAuth(env = process.env) {
    const secreto = env.JWT_SECRET?.trim();
    if (!secreto || secreto.length < 32) {
        throw new Error("Falta JWT_SECRET en el .env (mínimo 32 caracteres).");
    }

    const expiracionSegundos = Number(env.JWT_EXPIRACION_SEGUNDOS ?? 3600);
    if (!Number.isInteger(expiracionSegundos) || expiracionSegundos <= 0) {
        throw new Error("JWT_EXPIRACION_SEGUNDOS debe ser un entero positivo.");
    }

    return {
        secreto,
        expiracionSegundos,
        rondasHash: 10,
        cookie: {
            nombre: NOMBRE_COOKIE_AUTH,
            // En producción (HTTPS) la cookie solo viaja cifrada.
            secure: env.COOKIE_SECURE === "true" || env.NODE_ENV === "production",
        },
    };
}

export function cargarOrigenesPermitidos(env = process.env) {
    const origenes = (env.ALLOWED_ORIGINS ?? "")
        .split(",")
        .map(origen => origen.trim())
        .filter(Boolean);
    return origenes.length ? origenes : ["http://localhost:3000"];
}
