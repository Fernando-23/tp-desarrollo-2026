import nodemailer from "nodemailer";

export class GmailEmailNotificador {
    constructor({ usuario, password, timeoutMs = 10000 }, crearTransporte = nodemailer.createTransport) {
        this.remitente = usuario;
        this.transporte = crearTransporte({
            service: "gmail",
            auth: { user: usuario, pass: password },
            connectionTimeout: timeoutMs,
            greetingTimeout: timeoutMs,
            socketTimeout: timeoutMs,
            dnsTimeout: timeoutMs,
        });
    }

    async enviar({ destino, contenido, contexto }) {
        const resultado = await this.transporte.sendMail({
            from: this.remitente,
            to: destino,
            subject: "Nueva notificación de colaboración",
            text: [
                `Colectivo: ${contexto.colectivo}`,
                `Proyecto: ${contexto.proyecto}`,
                `Perfil: ${contexto.perfil}`,
                "",
                contenido,
            ].join("\n"),
        });

        const aceptado = Array.isArray(resultado?.accepted) && resultado.accepted.some(email =>
            typeof email === "string" && email.toLowerCase() === destino.toLowerCase());
        if (!aceptado) {
            throw new Error("Gmail no confirmó la aceptación del email.");
        }

        return true;
    }
}
