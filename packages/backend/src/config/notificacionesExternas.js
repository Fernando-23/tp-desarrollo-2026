import { MedioDeContacto } from "../domain/MedioDeContacto.js";
import { TipoMedioContacto } from "../domain/enums/TipoMedioContacto.js";

export function cargarNotificacionesExternas(entorno = process.env) {
    const habilitadas = entorno.NOTIFICACIONES_EXTERNAS_HABILITADAS?.trim() ?? "false";
    if (habilitadas === "false") return { habilitadas: false };

    if (habilitadas !== "true") {
        console.warn("NOTIFICACIONES_EXTERNAS_HABILITADAS debe ser true o false. Réplicas deshabilitadas.");
        return { habilitadas: false };
    }

    const usuario = entorno.GMAIL_USER?.trim() ?? "";
    const password = entorno.GMAIL_APP_PASSWORD?.replace(/\s/g, "") ?? "";
    const timeoutMs = Number(entorno.EMAIL_TIMEOUT_MS ?? "10000");
    let email = null;

    if (usuario || password) {
        try {
            MedioDeContacto.validarValor(TipoMedioContacto.EMAIL, usuario);
            if (!password || !Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
                throw new Error("Configuración de email inválida.");
            }
            email = { usuario, password, timeoutMs };
        } catch {
            console.warn("Configuración EMAIL incompleta o inválida. Canal EMAIL deshabilitado; el envío interno continúa disponible.");
        }
    }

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
