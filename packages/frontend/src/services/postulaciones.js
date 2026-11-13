import { request } from "./http";

const estados = ["PENDIENTE", "ACEPTADA", "RECHAZADA", "BAJA"];
const esFecha = valor => typeof valor === "string" && !Number.isNaN(Date.parse(valor));
const esFechaOpcional = valor => valor === null || esFecha(valor);

function esPostulacionPropia(postulacion, personaId) {
  return postulacion &&
    ["id", "proyectoId", "perfilId"].every(campo => typeof postulacion[campo] === "string" && postulacion[campo].length > 0) &&
    estados.includes(postulacion.estado) &&
    typeof postulacion.esAnonima === "boolean" &&
    postulacion.personaId === (postulacion.esAnonima ? null : personaId) &&
    esFecha(postulacion.fechaPostulacion) &&
    esFechaOpcional(postulacion.fechaRevision) &&
    esFechaOpcional(postulacion.fechaBaja) &&
    [null, "COLECTIVO", "PERSONA_COLABORADORA"].includes(postulacion.origenBaja);
}

async function modificar(colectivoId, id, operacion, estado) {
  const postulacion = await request(`/colectivos/${encodeURIComponent(colectivoId)}/postulaciones/${encodeURIComponent(id)}/${operacion}`, { method: "PATCH" });
  if (!postulacion || postulacion.id !== id || postulacion.estado !== estado) throw new Error("El servidor no confirmó el estado de la postulación. Actualizá el listado antes de repetir la operación.");
  return postulacion;
}

export const postulacionesService = {
  crear: async (personaId, { proyectoId, perfilId, esAnonima = false }) => {
    const postulacion = await request(`/colaboradores/${encodeURIComponent(personaId)}/postulaciones`, {
      method: "POST", body: { proyectoId, perfilId, esAnonima },
    });
    if (!esPostulacionPropia(postulacion, personaId) || postulacion.proyectoId !== proyectoId || postulacion.perfilId !== perfilId || postulacion.esAnonima !== esAnonima || postulacion.estado !== "PENDIENTE" || postulacion.fechaRevision !== null || postulacion.fechaBaja !== null || postulacion.origenBaja !== null) throw new Error("El servidor no confirmó el envío. Consultá Mis postulaciones antes de volver a enviarla.");
    return postulacion;
  },
  revisar: (colectivoId, id, decision) => {
    if (!["aceptacion", "rechazo"].includes(decision)) throw new Error("La decisión de revisión no es válida.");
    return modificar(colectivoId, id, decision, decision === "aceptacion" ? "ACEPTADA" : "RECHAZADA");
  },
  darDeBaja: (colectivoId, id) => modificar(colectivoId, id, "baja", "BAJA"),
  listarPorColectivo: async (colectivoId, signal) => {
    const postulaciones = await request(`/colectivos/${encodeURIComponent(colectivoId)}/postulaciones`, { signal });
    if (!Array.isArray(postulaciones) || !postulaciones.every(p => p && typeof p.id === "string" && typeof p.estado === "string" && (p.estado !== "ACEPTADA" || (typeof p.personaId === "string" && p.personaColaboradora?.id === p.personaId && Array.isArray(p.personaColaboradora.mediosDeContacto) && p.personaColaboradora.mediosDeContacto.every(m => m && typeof m.id === "string" && typeof m.tipo === "string" && typeof m.valor === "string"))))) throw new Error("El servidor no devolvió las postulaciones del colectivo en un formato válido.");
    return postulaciones;
  },

  listarPorPersona: async (personaId, signal) => {
    const postulaciones = await request(`/colaboradores/${encodeURIComponent(personaId)}/postulaciones`, { signal });
    if (!Array.isArray(postulaciones) || !postulaciones.every(p => esPostulacionPropia(p, personaId))) throw new Error("El servidor no devolvió tus postulaciones en un formato válido.");
    return postulaciones;
  },

  darDeBajaPersona: async (personaId, proyectoId) => {
    const bajas = await request(`/colaboradores/${encodeURIComponent(personaId)}/proyectos/${encodeURIComponent(proyectoId)}/participacion`, { method: "DELETE" });
    if (!Array.isArray(bajas) || !bajas.length || !bajas.every(p => esPostulacionPropia(p, personaId) && p.proyectoId === proyectoId && p.estado === "BAJA" && p.origenBaja === "PERSONA_COLABORADORA")) throw new Error("El servidor no confirmó la baja. Actualizá el listado antes de repetir la operación.");
    return bajas;
  },
};
