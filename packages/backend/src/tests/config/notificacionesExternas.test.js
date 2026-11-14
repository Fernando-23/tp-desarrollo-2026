import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { cargarNotificacionesExternas } from "../../config/notificacionesExternas.js";

const brevo = {
    NOTIFICACIONES_EXTERNAS_HABILITADAS: "true",
    EMAIL_PROVEEDOR: "brevo",
    BREVO_API_KEY: "xkeysib-clave-de-prueba",
    BREVO_REMITENTE_EMAIL: "avisos@example.org",
    BREVO_REMITENTE_NOMBRE: "Código a Voluntad",
};

const gmail = {
    NOTIFICACIONES_EXTERNAS_HABILITADAS: "true",
    EMAIL_PROVEEDOR: "gmail",
    GMAIL_USER: "cuenta@gmail.com",
    GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop",
};

describe("cargarNotificacionesExternas: canal EMAIL", () => {
    let aviso;
    beforeEach(() => { aviso = jest.spyOn(console, "warn").mockImplementation(() => {}); });
    afterEach(() => aviso.mockRestore());

    test("deshabilitadas no carga ningún canal", () => {
        expect(cargarNotificacionesExternas({ ...brevo, NOTIFICACIONES_EXTERNAS_HABILITADAS: "false" })).toEqual({ habilitadas: false });
    });

    test("Brevo completo arma la configuración del notificador", () => {
        const { email } = cargarNotificacionesExternas({ ...brevo, EMAIL_TIMEOUT_MS: "5000" });

        expect(email).toEqual({
            proveedor: "brevo",
            apiKey: "xkeysib-clave-de-prueba",
            remitente: { email: "avisos@example.org", nombre: "Código a Voluntad" },
            timeoutMs: 5000,
        });
        expect(aviso).not.toHaveBeenCalled();
    });

    test("el proveedor no distingue mayúsculas ni espacios", () => {
        expect(cargarNotificacionesExternas({ ...brevo, EMAIL_PROVEEDOR: "  Brevo " }).email?.proveedor).toBe("brevo");
    });

    test("Brevo sin nombre de remitente usa null", () => {
        const { email } = cargarNotificacionesExternas({ ...brevo, BREVO_REMITENTE_NOMBRE: "" });
        expect(email.remitente).toEqual({ email: "avisos@example.org", nombre: null });
    });

    test("Brevo sin ninguna variable deja el canal apagado sin avisar", () => {
        const { email } = cargarNotificacionesExternas({ NOTIFICACIONES_EXTERNAS_HABILITADAS: "true", EMAIL_PROVEEDOR: "brevo" });
        expect(email).toBeNull();
        expect(aviso).not.toHaveBeenCalled();
    });

    test.each([
        ["sin api key", { BREVO_API_KEY: "" }],
        ["api key con espacios", { BREVO_API_KEY: "xkeysib-abc def" }],
        ["sin remitente", { BREVO_REMITENTE_EMAIL: "" }],
        ["remitente inválido", { BREVO_REMITENTE_EMAIL: "no-es-un-email" }],
        ["timeout inválido", { EMAIL_TIMEOUT_MS: "0" }],
        ["timeout no entero", { EMAIL_TIMEOUT_MS: "1.5" }],
        ["nombre demasiado largo", { BREVO_REMITENTE_NOMBRE: "x".repeat(71) }],
    ])("Brevo %s deshabilita EMAIL y avisa", (_caso, cambios) => {
        const resultado = cargarNotificacionesExternas({ ...brevo, ...cambios });

        expect(resultado.habilitadas).toBe(true);
        expect(resultado.email).toBeNull();
        expect(aviso).toHaveBeenCalledTimes(1);
    });

    test("una clave SMTP de Brevo se rechaza con un aviso específico", () => {
        const { email } = cargarNotificacionesExternas({ ...brevo, BREVO_API_KEY: "xsmtpsib-clave-smtp" });

        expect(email).toBeNull();
        expect(aviso).toHaveBeenCalledWith(expect.stringMatching(/clave SMTP/));
    });

    test("ningún aviso incluye la api key", () => {
        cargarNotificacionesExternas({ ...brevo, BREVO_REMITENTE_EMAIL: "invalido" });
        cargarNotificacionesExternas({ ...brevo, BREVO_API_KEY: "xsmtpsib-secreta" });

        const avisos = aviso.mock.calls.flat().join(" ");
        expect(avisos).not.toContain("xkeysib-clave-de-prueba");
        expect(avisos).not.toContain("xsmtpsib-secreta");
    });

    test("un proveedor desconocido deshabilita EMAIL", () => {
        const { email } = cargarNotificacionesExternas({ ...brevo, EMAIL_PROVEEDOR: "sendgrid" });

        expect(email).toBeNull();
        expect(aviso).toHaveBeenCalledWith(expect.stringMatching(/EMAIL_PROVEEDOR/));
    });

    test("sin EMAIL_PROVEEDOR se usa Brevo", () => {
        const { EMAIL_PROVEEDOR, ...sinProveedor } = brevo;
        const { email } = cargarNotificacionesExternas(sinProveedor);

        expect(email.proveedor).toBe("brevo");
    });

    test("sin EMAIL_PROVEEDOR las variables de Gmail no alcanzan para activar EMAIL", () => {
        const { EMAIL_PROVEEDOR, ...soloGmail } = gmail;
        expect(cargarNotificacionesExternas(soloGmail).email).toBeNull();
    });

    test("con EMAIL_PROVEEDOR=gmail arma la configuración de Gmail", () => {
        const { email } = cargarNotificacionesExternas(gmail);

        expect(email).toEqual({ proveedor: "gmail", usuario: "cuenta@gmail.com", password: "abcdefghijklmnop", timeoutMs: 10000 });
    });

    test("con EMAIL_PROVEEDOR=brevo se ignoran las variables de Gmail", () => {
        const { email } = cargarNotificacionesExternas({ ...gmail, ...brevo });
        expect(email.proveedor).toBe("brevo");
    });

    test("con EMAIL_PROVEEDOR=gmail se ignoran las variables de Brevo", () => {
        const { email } = cargarNotificacionesExternas({ ...brevo, ...gmail });
        expect(email.proveedor).toBe("gmail");
    });

    test("Gmail incompleto sigue deshabilitando EMAIL como antes", () => {
        const { email } = cargarNotificacionesExternas({ ...gmail, GMAIL_APP_PASSWORD: "" });

        expect(email).toBeNull();
        expect(aviso).toHaveBeenCalledTimes(1);
    });
});
