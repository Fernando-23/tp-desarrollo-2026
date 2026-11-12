import { request } from "./http";
import { validarPersonas } from "./colaboradores";

export const proyectosService = {
  crear: async (body) => {
    const proyecto = await request("/proyectos", { method: "POST", body });
    if (
      !proyecto ||
      typeof proyecto.id !== "string" ||
      proyecto.colectivoId !== body.colectivoId ||
      !Array.isArray(proyecto.perfiles)
    )
      throw new Error(
        "El servidor no devolvió el proyecto creado en un formato válido. Consultá Mis proyectos antes de volver a publicar.",
      );
    return proyecto;
  },
  listarPorColectivo: async (colectivoId, signal, query = "") => {
    const busqueda = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    const proyectos = await request(
      `/colectivos/${encodeURIComponent(colectivoId)}/proyectos${busqueda}`,
      { signal },
    );
    if (
      !Array.isArray(proyectos) ||
      !proyectos.every(
        (p) =>
          p &&
          typeof p.id === "string" &&
          p.colectivoId === colectivoId &&
          Array.isArray(p.perfiles) &&
          p.perfiles.every((perfil) => perfil && typeof perfil.id === "string"),
      )
    )
      throw new Error(
        "El servidor no devolvió los proyectos del colectivo en un formato válido.",
      );
    return proyectos;
  },
  personasCompatibles: async (proyectoId, perfilId, signal) =>
    validarPersonas(
      await request(
        `/proyectos/${encodeURIComponent(proyectoId)}/perfiles/${encodeURIComponent(perfilId)}/colaboradores-compatibles`,
        { signal },
      ),
    ),
  // El backend toma el colectivo de la sesión y responde 403 si no es el dueño.
  actualizar: (id, body) =>
    request(`/proyectos/${encodeURIComponent(id)}`, {
      method: "PATCH",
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
  buscar: async (query, signal) => {
    const proyectos = await request(`/proyectos/buscador?q=${encodeURIComponent(query)}`, { signal });
    if (!Array.isArray(proyectos)) throw new Error("El servidor no devolvió resultados de búsqueda válidos.");
    return proyectos;
  },
};
