export class TwilioSmsNotificador {
    constructor({ accountSid, authToken, remitente, timeoutMs = 10000 }, fetchHttp = globalThis.fetch) {
        this.accountSid = accountSid;
        this.authToken = authToken;
        this.remitente = remitente;
        this.timeoutMs = timeoutMs;
        this.fetchHttp = fetchHttp;
    }

    async enviar({ destino, contenido }) {
        const respuesta = await this.fetchHttp(`https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`, {
            method: "POST",
            headers: {
                "Authorization": `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64")}`,
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({ To: destino, From: this.remitente, Body: contenido }),
            signal: AbortSignal.timeout(this.timeoutMs),
        });

        if (!respuesta.ok) {
            await respuesta.body?.cancel();
            throw new Error("Twilio no aceptó el SMS.");
        }

        const resultado = await respuesta.json();
        const estadosAceptados = ["accepted", "queued", "sending", "sent", "delivered"];
        if (typeof resultado?.sid !== "string" || !resultado.sid.trim() || !estadosAceptados.includes(resultado.status)) {
            throw new Error("Twilio no confirmó la aceptación del SMS.");
        }

        return true;
    }
}
