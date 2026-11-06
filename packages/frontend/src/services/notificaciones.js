import { request } from "./http";

function esNotificacion(message, colectivoId) {
  return (
    message &&
    message.colectivoId === colectivoId &&
    ["id", "personaId", "proyectoId", "perfilId"].every(
      (key) => typeof message[key] === "string" && message[key].length > 0,
    ) &&
    typeof message.contenido === "string" &&
    typeof message.fecha === "string" &&
    !Number.isNaN(Date.parse(message.fecha))
  );
}

export const notificacionesService = {
  listarEnviadas: async (colectivoId, signal) => {
    const messages = await request(
      `/colectivos/${encodeURIComponent(colectivoId)}/notificaciones`,
      { signal },
    );
    if (
      !Array.isArray(messages) ||
      !messages.every((message) => esNotificacion(message, colectivoId))
    )
      throw new Error(
        "El servidor no devolvió los mensajes del colectivo en un formato válido.",
      );
    return messages;
  },
  enviar: async (colectivoId, body) => {
    const message = await request(
      `/colectivos/${encodeURIComponent(colectivoId)}/notificaciones`,
      { method: "POST", body },
    );
    if (
      !esNotificacion(message, colectivoId) ||
      ["personaId", "proyectoId", "perfilId"].some(
        (key) => message[key] !== body[key],
      )
    )
      throw new Error(
        "El servidor no confirmó la invitación. Consultá Mensajes enviados antes de repetir el envío.",
      );
    return message;
  },
};
