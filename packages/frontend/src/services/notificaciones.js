import { request } from "./http";

function esNotificacion(message, colectivoId) {
  return message && (colectivoId === undefined || message.colectivoId === colectivoId) && ["id", "fecha", "contenido", "colectivoId", "personaId", "perfilId"].every(key => typeof message[key] === "string" && message[key].length > 0) && !Number.isNaN(Date.parse(message.fecha));
}

export const notificacionesService = {
  listarEnviadas: async (colectivoId, signal) => {
    const messages = await request(`/colectivos/${encodeURIComponent(colectivoId)}/notificaciones`, { signal });
    if (!Array.isArray(messages) || !messages.every(message => esNotificacion(message, colectivoId))) throw new Error("El servidor no devolvió los mensajes del colectivo en un formato válido.");
    return messages;
  },
  listarRecibidas: async (personaId, signal) => {
    const messages = await request(`/colaboradores/${encodeURIComponent(personaId)}/notificaciones`, { signal });
    console.log("Llega aca arriba");
    if (!Array.isArray(messages) || !messages.every(message => esNotificacion(message) && message.personaId === personaId)) throw new Error("El servidor no devolvió tus mensajes en un formato válido.");
    console.log("Llega aca abajo")
    return messages;
  },
  enviar: async (colectivoId, body) => {
    const message = await request(`/colectivos/${encodeURIComponent(colectivoId)}/notificaciones`, { method: "POST", body });
    if (!esNotificacion(message, colectivoId) || ["personaId", "perfilId"].some(key => message[key] !== body[key])) throw new Error("El servidor no confirmó la invitación. Consultá Mensajes enviados antes de repetir el envío.");
    return message;
  },
};
