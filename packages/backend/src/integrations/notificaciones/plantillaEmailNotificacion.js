// Contenido común de los emails de notificación, compartido por todos los proveedores de EMAIL.
export const ASUNTO_NOTIFICACION = "Nueva notificación de colaboración";

const ENTIDADES_HTML = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };

export const escaparHtml = valor => String(valor ?? "").replace(/[&<>"']/g, caracter => ENTIDADES_HTML[caracter]);

export function armarEmailNotificacion(contenido, contexto = {}) {
    const datos = [
        ["Colectivo", contexto.colectivo],
        ["Proyecto", contexto.proyecto],
        ["Perfil", contexto.perfil],
    ];

    const texto = [...datos.map(([etiqueta, valor]) => `${etiqueta}: ${valor}`), "", contenido].join("\n");

    const html = [
        `<p>${datos.map(([etiqueta, valor]) => `<strong>${etiqueta}:</strong> ${escaparHtml(valor)}`).join("<br>")}</p>`,
        `<p>${escaparHtml(contenido).replace(/\r?\n/g, "<br>")}</p>`,
    ].join("");

    return { asunto: ASUNTO_NOTIFICACION, texto, html };
}
