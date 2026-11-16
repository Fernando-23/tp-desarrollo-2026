import { MedioDeContacto } from "../domain/MedioDeContacto.js";
import { TipoMedioContacto } from "../domain/enums/TipoMedioContacto.js";

export function cargarNotificacionesExternas(entorno = process.env) {
    const habilitadas = entorno.NOTIFICACIONES_EXTERNAS_HABILITADAS?.trim() ?? "false";
    if (habilitadas === "false") return { habilitadas: false };

    if (habilitadas !== "true") {
        console.warn("NOTIFICACIONES_EXTERNAS_HABILITADAS debe ser true o false. Réplicas deshabilitadas.");
        return { habilitadas: false };
    }

    const email = cargarEmail(entorno);

    const accountSid = entorno.TWILIO_ACCOUNT_SID?.trim() ?? "";
    const authToken = entorno.TWILIO_AUTH_TOKEN?.trim() ?? "";
    const smsRemitente = entorno.TWILIO_SMS_FROM?.trim() ?? "";
    const twilioTimeoutMs = Number(entorno.TWILIO_TIMEOUT_MS ?? "10000");
    let sms = null;

    if (smsRemitente) {
        try {
            MedioDeContacto.validarValor(TipoMedioContacto.SMS, smsRemitente);
            if (!/^AC[0-9a-fA-F]{32}$/.test(accountSid) || !authToken || /\s/.test(authToken) || !Number.isInteger(twilioTimeoutMs) || twilioTimeoutMs <= 0 || twilioTimeoutMs > 2_147_483_647) {
                throw new Error("Configuración de SMS inválida.");
            }
            sms = { accountSid, authToken, remitente: smsRemitente, timeoutMs: twilioTimeoutMs };
        } catch {
            console.warn("Configuración SMS incompleta o inválida. Canal SMS deshabilitado; el envío interno continúa disponible.");
        }
    }

    const whatsappRemitente = entorno.TWILIO_WHATSAPP_FROM?.trim() ?? "";
    const contentSid = entorno.TWILIO_WHATSAPP_CONTENT_SID?.trim() ?? "";
    let whatsapp = null;

    if (whatsappRemitente || contentSid) {
        try {
            MedioDeContacto.validarValor(TipoMedioContacto.WHATSAPP, whatsappRemitente);
            if (!/^AC[0-9a-fA-F]{32}$/.test(accountSid) || !authToken || /\s/.test(authToken) || !/^HX[0-9a-fA-F]{32}$/.test(contentSid) || !Number.isInteger(twilioTimeoutMs) || twilioTimeoutMs <= 0 || twilioTimeoutMs > 2_147_483_647) {
                throw new Error("Configuración de WhatsApp inválida.");
            }
            whatsapp = { accountSid, authToken, remitente: whatsappRemitente, contentSid, timeoutMs: twilioTimeoutMs };
        } catch {
            console.warn("Configuración WHATSAPP incompleta o inválida. Canal WHATSAPP deshabilitado; el envío interno continúa disponible.");
        }
    }

    return { habilitadas: true, email, sms, whatsapp };
}

const PROVEEDORES_EMAIL = ["gmail", "brevo"];
const AVISO_EMAIL = "Configuración EMAIL incompleta o inválida. Canal EMAIL deshabilitado; el envío interno continúa disponible.";
const esTimeoutValido = valor => Number.isInteger(valor) && valor > 0 && valor <= 2_147_483_647;

export function cargarEmail(entorno = process.env) {
    const proveedor = entorno.EMAIL_PROVEEDOR?.trim().toLowerCase() || "brevo";
    if (!PROVEEDORES_EMAIL.includes(proveedor)) {
        console.warn(`EMAIL_PROVEEDOR debe ser ${PROVEEDORES_EMAIL.join(" o ")}. Canal EMAIL deshabilitado; el envío interno continúa disponible.`);
        return null;
    }

    const timeoutMs = Number(entorno.EMAIL_TIMEOUT_MS ?? "10000");
    return proveedor === "brevo" ? cargarEmailBrevo(entorno, timeoutMs) : cargarEmailGmail(entorno, timeoutMs);
}

function cargarEmailGmail(entorno, timeoutMs) {
    const usuario = entorno.GMAIL_USER?.trim() ?? "";
    const password = entorno.GMAIL_APP_PASSWORD?.replace(/\s/g, "") ?? "";
    if (!usuario && !password) return null;

    try {
        MedioDeContacto.validarValor(TipoMedioContacto.EMAIL, usuario);
        if (!password || !esTimeoutValido(timeoutMs)) throw new Error("Configuración de email inválida.");
        return { proveedor: "gmail", usuario, password, timeoutMs };
    } catch {
        console.warn(AVISO_EMAIL);
        return null;
    }
}

function cargarEmailBrevo(entorno, timeoutMs) {
    const apiKey = entorno.BREVO_API_KEY?.trim() ?? "";
    const remitenteEmail = entorno.BREVO_REMITENTE_EMAIL?.trim() ?? "";
    const remitenteNombre = entorno.BREVO_REMITENTE_NOMBRE?.trim() ?? "";
    if (!apiKey && !remitenteEmail) return null;

    try {
        MedioDeContacto.validarValor(TipoMedioContacto.EMAIL, remitenteEmail);
        if (!apiKey || /\s/.test(apiKey) || remitenteNombre.length > 70 || !esTimeoutValido(timeoutMs)) {
            throw new Error("Configuración de email inválida.");
        }
        // La clave de SMTP (xsmtpsib-) no autentica contra la API HTTP.
        if (apiKey.startsWith("xsmtpsib-")) {
            console.warn("BREVO_API_KEY es una clave SMTP; se necesita una API key v3 (xkeysib-).");
            return null;
        }
        return {
            proveedor: "brevo",
            apiKey,
            remitente: { email: remitenteEmail, nombre: remitenteNombre || null },
            timeoutMs,
        };
    } catch {
        console.warn(AVISO_EMAIL);
        return null;
    }
}
