export class TwilioWhatsAppNotificador {
    constructor({ accountSid, authToken, remitente, contentSid, timeoutMs = 10000 }, fetchHttp = globalThis.fetch) {
        this.accountSid = accountSid;
        this.authToken = authToken;
        this.remitente = remitente;
        this.contentSid = contentSid;
        this.timeoutMs = timeoutMs;
        this.fetchHttp = fetchHttp;
    }

    async enviar({ destino }) {
        const respuesta = await this.fetchHttp(`https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`, {
            method: "POST",
            headers: {
                "Authorization": `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64")}`,
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
                To: `whatsapp:${destino}`,
                From: `whatsapp:${this.remitente}`,
                ContentSid: this.contentSid,
            }),
            signal: AbortSignal.timeout(this.timeoutMs),
        });

        if (!respuesta.ok) {
            await respuesta.body?.cancel();
            throw new Error("Twilio no aceptó el WhatsApp.");
        }

        const resultado = await respuesta.json();
        const estadosAceptados = ["accepted", "queued", "sending", "sent", "delivered", "read"];
        if (typeof resultado?.sid !== "string" || !resultado.sid.trim() || !estadosAceptados.includes(resultado.status)) {
            throw new Error("Twilio no confirmó la aceptación del WhatsApp.");
        }

        return true;
    }
}
