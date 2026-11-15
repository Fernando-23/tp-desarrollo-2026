import { request } from "./http";

function esNotificacion(message, colectivoId) {
  return message && (colectivoId === undefined || message.colectivoId === colectivoId) && ["id", "fecha", "contenido", "colectivoId", "personaId", "proyectoId", "perfilId"].every(key => typeof message[key] === "string" && message[key].length > 0) && !Number.isNaN(Date.parse(message.fecha));
}

export const notificacionesService = {
  enviarAVarias: async (colectivoId, { personaIds, ...body }, { onProgress, isActive = () => true } = {}) => {
    const ids = [...new Set(personaIds)];
    const resultados = [];
    let sinPermiso = false;
    for (const personaId of ids) {
      if (!isActive() || sinPermiso) {
        resultados.push({ personaId, estado: "NO_ENVIADA", detalle: "El envío se detuvo antes de procesar esta destinataria." });
        continue;
      }
      onProgress?.({ actual: resultados.length + 1, total: ids.length });
      try {
        const notificacion = await notificacionesService.enviar(colectivoId, { ...body, personaId });
        resultados.push({ personaId, estado: "ENVIADA", notificacion });
      } catch (error) {
        const rechazada = [400, 401, 403, 404, 409, 422].includes(error.status);
        resultados.push({ personaId, estado: rechazada ? "RECHAZADA" : "SIN_CONFIRMAR", detalle: error.message });
        if (error.status === 401 || error.status === 403) sinPermiso = true;
      }
    }
    return resultados;
  },
  listarEnviadas: async (colectivoId, signal) => {
    const messages = await request(`/colectivos/${encodeURIComponent(colectivoId)}/notificaciones`, { signal });
    if (!Array.isArray(messages) || !messages.every(message => esNotificacion(message, colectivoId))) throw new Error("El servidor no devolvió los mensajes del colectivo en un formato válido.");
    return messages;
  },
  listarRecibidas: async (personaId, signal) => {
    const messages = await request(`/colaboradores/${encodeURIComponent(personaId)}/notificaciones`, { signal });
    if (!Array.isArray(messages) || !messages.every(message => esNotificacion(message) && message.personaId === personaId)) throw new Error("El servidor no devolvió tus mensajes en un formato válido.");
    return messages;
  },
  enviar: async (colectivoId, body) => {
    const message = await request(`/colectivos/${encodeURIComponent(colectivoId)}/notificaciones`, { method: "POST", body });
    if (!esNotificacion(message, colectivoId) || ["personaId", "proyectoId", "perfilId"].some(key => message[key] !== body[key])) throw new Error("El servidor no confirmó la invitación. Consultá Mensajes enviados antes de repetir el envío.");
    return message;
  },
};
