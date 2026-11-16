import { armarEmailNotificacion } from "./plantillaEmailNotificacion.js";

export const URL_BREVO_EMAIL = "https://api.brevo.com/v3/smtp/email";

export class BrevoEmailNotificador {
    constructor({ apiKey, remitente, timeoutMs = 10000 }, fetchHttp = globalThis.fetch) {
        this.apiKey = apiKey;
        this.remitente = remitente;
        this.timeoutMs = timeoutMs;
        this.fetchHttp = fetchHttp;
    }

    async enviar({ destino, contenido, contexto }) {
        const { asunto, texto, html } = armarEmailNotificacion(contenido, contexto);
        return this.enviarEmail({ destino, asunto, texto, html });
    }

    async enviarEmail({ destino, asunto, texto, html }) {
        const sender = { email: this.remitente.email, ...(this.remitente.nombre && { name: this.remitente.nombre }) };

        const respuesta = await this.fetchHttp(URL_BREVO_EMAIL, {
            method: "POST",
            headers: {
                "api-key": this.apiKey,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            body: JSON.stringify({
                sender,
                to: [{ email: destino }],
                subject: asunto,
                textContent: texto,
                htmlContent: html,
            }),
            signal: AbortSignal.timeout(this.timeoutMs),
        });

        if (!respuesta.ok) {
            await respuesta.body?.cancel();
            throw new Error(`Brevo no aceptó el email (HTTP ${respuesta.status}).`);
        }

        const resultado = await respuesta.json();
        if (typeof resultado?.messageId !== "string" || !resultado.messageId.trim()) {
            throw new Error("Brevo no confirmó la aceptación del email.");
        }

        return true;
    }
}
