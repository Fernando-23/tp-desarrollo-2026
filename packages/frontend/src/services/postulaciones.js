import { request } from "./http";

export const postulacionesService = {
  listarPorColectivo: async (colectivoId, signal) => {
    const postulaciones = await request(
      `/colectivos/${encodeURIComponent(colectivoId)}/postulaciones`,
      { signal },
    );
    if (
      !Array.isArray(postulaciones) ||
      !postulaciones.every(
        (p) =>
          p &&
          typeof p.id === "string" &&
          typeof p.estado === "string" &&
          (p.estado !== "ACEPTADA" ||
            (typeof p.personaId === "string" &&
              p.personaColaboradora?.id === p.personaId &&
              Array.isArray(p.personaColaboradora.mediosDeContacto) &&
              p.personaColaboradora.mediosDeContacto.every(
                (m) =>
                  m &&
                  typeof m.id === "string" &&
                  typeof m.tipo === "string" &&
                  typeof m.valor === "string",
              ))),
      )
    )
      throw new Error(
        "El servidor no devolvió las postulaciones del colectivo en un formato válido.",
      );
    return postulaciones;
  },
};
