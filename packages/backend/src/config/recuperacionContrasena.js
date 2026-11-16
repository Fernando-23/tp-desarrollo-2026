import { cargarEmail } from "./notificacionesExternas.js";
import { cargarOrigenesPermitidos } from "./auth.js";

export const VIGENCIA_ENLACE_MINUTOS = 10;

// La recuperación usa el mismo proveedor de email (BREVO_* o GMAIL_*) que las notificaciones,
// pero no depende de NOTIFICACIONES_EXTERNAS_HABILITADAS: sin ella nadie podría recuperar su cuenta.
export function cargarConfiguracionRecuperacion(entorno = process.env) {
    const appUrl = (entorno.APP_URL?.trim() || cargarOrigenesPermitidos(entorno)[0]).replace(/\/+$/, "");
    // Solo para probar en local sin proveedor de email. Es opt-in: con el enlace cualquiera
    // podría cambiar la contraseña, así que nunca debe quedar en los logs del deploy.
    const mostrarEnlaceEnConsola = entorno.RECUPERACION_ENLACE_EN_CONSOLA?.trim() === "true";
    const email = cargarEmail(entorno);
    if (!email && !mostrarEnlaceEnConsola) {
        console.warn("Sin proveedor de email: la recuperación de contraseña no va a enviar enlaces.");
    }
    return {
        appUrl,
        email,
        vigenciaMinutos: VIGENCIA_ENLACE_MINUTOS,
        rondasHash: 10,
        mostrarEnlaceEnConsola,
    };
}
