import { request } from "./http";

export const proyectosService = {
  actualizar: (id, body, colectivoId) =>
    request(`/proyectos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "X-Colectivo-Id": colectivoId },
      body,
    }),
  obtener: async (id, signal) => {
    const proyecto = await request(`/proyectos/${encodeURIComponent(id)}`, {
      signal,
    });
    if (
      !proyecto ||
      typeof proyecto !== "object" ||
      Array.isArray(proyecto) ||
      typeof proyecto.id !== "string" ||
      !Array.isArray(proyecto.perfiles) ||
      !Array.isArray(proyecto.hitos) ||
      !(
        proyecto.porcentajeAvance === null ||
        typeof proyecto.porcentajeAvance === "number"
      )
    )
      throw new Error("El servidor no devolvió un detalle de proyecto válido.");
    return proyecto;
  },
  listar: async (signal) => {
    const proyectos = await request("/proyectos", { signal });
    if (!Array.isArray(proyectos))
      throw new Error(
        "El servidor no devolvió un listado de proyectos válido.",
      );
    return proyectos;
  },
};
