import { describe, expect, jest, test } from "@jest/globals";
import { BrevoEmailNotificador, URL_BREVO_EMAIL } from "../../integrations/notificaciones/BrevoEmailNotificador.js";
import { armarEmailNotificacion } from "../../integrations/notificaciones/plantillaEmailNotificacion.js";

const API_KEY = "xkeysib-clave-de-prueba";
const contexto = { colectivo: "Manos Unidas", proyecto: "Plataforma de turnos", perfil: "Backend" };
const mensaje = { destino: "persona@example.org", contenido: "Hola, ¿te sumás?", contexto };

const respuestaJson = (status, cuerpo) => ({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn(async () => cuerpo),
    body: { cancel: jest.fn(async () => {}) },
});

const crearNotificador = (respuesta, remitente = { email: "avisos@example.org", nombre: "Código a Voluntad" }) => {
    const fetchHttp = jest.fn(async () => respuesta);
    const notificador = new BrevoEmailNotificador({ apiKey: API_KEY, remitente, timeoutMs: 1234 }, fetchHttp);
    return { notificador, fetchHttp };
};

describe("BrevoEmailNotificador", () => {
    test("envía el email a la API transaccional de Brevo con la api-key y el contenido", async () => {
        const { notificador, fetchHttp } = crearNotificador(respuestaJson(201, { messageId: "<abc@smtp-relay.brevo.com>" }));

        await expect(notificador.enviar(mensaje)).resolves.toBe(true);

        expect(fetchHttp).toHaveBeenCalledTimes(1);
        const [url, opciones] = fetchHttp.mock.calls[0];
        expect(url).toBe(URL_BREVO_EMAIL);
        expect(opciones.method).toBe("POST");
        expect(opciones.headers["api-key"]).toBe(API_KEY);
        expect(opciones.headers["Content-Type"]).toBe("application/json");
        expect(opciones.signal).toBeInstanceOf(AbortSignal);

        const plantilla = armarEmailNotificacion(mensaje.contenido, contexto);
        expect(JSON.parse(opciones.body)).toEqual({
            sender: { email: "avisos@example.org", name: "Código a Voluntad" },
            to: [{ email: "persona@example.org" }],
            subject: plantilla.asunto,
            textContent: plantilla.texto,
            htmlContent: plantilla.html,
        });
    });

    test("omite el nombre del remitente cuando no está configurado", async () => {
        const { notificador, fetchHttp } = crearNotificador(
            respuestaJson(201, { messageId: "<abc>" }),
            { email: "avisos@example.org", nombre: null },
        );

        await notificador.enviar(mensaje);

        expect(JSON.parse(fetchHttp.mock.calls[0][1].body).sender).toEqual({ email: "avisos@example.org" });
    });

    test("una respuesta no exitosa lanza error sin exponer la api-key ni leer el cuerpo", async () => {
        const respuesta = respuestaJson(401, { message: "Key not found" });
        const { notificador } = crearNotificador(respuesta);

        const error = await notificador.enviar(mensaje).catch(e => e);

        expect(error).toBeInstanceOf(Error);
        expect(error.message).toMatch(/HTTP 401/);
        expect(error.message).not.toContain(API_KEY);
        expect(respuesta.body.cancel).toHaveBeenCalled();
        expect(respuesta.json).not.toHaveBeenCalled();
    });

    test.each([
        ["sin messageId", {}],
        ["con messageId vacío", { messageId: "  " }],
        ["con cuerpo nulo", null],
    ])("una respuesta 201 %s no se toma como enviada", async (_caso, cuerpo) => {
        const { notificador } = crearNotificador(respuestaJson(201, cuerpo));

        await expect(notificador.enviar(mensaje)).rejects.toThrow("Brevo no confirmó la aceptación del email.");
    });

    test("propaga los errores de red o timeout para que la réplica los registre", async () => {
        const fetchHttp = jest.fn(async () => { throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }); });
        const notificador = new BrevoEmailNotificador({ apiKey: API_KEY, remitente: { email: "avisos@example.org" } }, fetchHttp);

        await expect(notificador.enviar(mensaje)).rejects.toThrow("timeout");
    });
});

describe("armarEmailNotificacion", () => {
    test("arma el texto plano con el contexto y el contenido", () => {
        const { asunto, texto } = armarEmailNotificacion("Hola", contexto);

        expect(asunto).toBe("Nueva notificación de colaboración");
        expect(texto).toBe("Colectivo: Manos Unidas\nProyecto: Plataforma de turnos\nPerfil: Backend\n\nHola");
    });

    test("escapa el HTML del contenido y del contexto", () => {
        const { html } = armarEmailNotificacion("<script>alert('x')</script>\nchau & gracias", { ...contexto, perfil: "<b>Front</b>" });

        expect(html).not.toContain("<script>");
        expect(html).not.toContain("<b>Front</b>");
        expect(html).toContain("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;<br>chau &amp; gracias");
        expect(html).toContain("&lt;b&gt;Front&lt;/b&gt;");
    });
});
