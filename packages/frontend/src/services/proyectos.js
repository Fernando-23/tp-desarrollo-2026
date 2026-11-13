import { request } from "./http";
import { validarPersonas } from "./colaboradores";

const coincidenciaValida = perfil => {
  if (typeof perfil.nombre !== "string") return false;
  const coincidencia = perfil.coincidencia;
  if (coincidencia === null) return true;
  if (!coincidencia || !["TOTAL", "PARCIAL"].includes(coincidencia.nivel)) return false;
  const { cantidadRequeridas, cantidadCoincidentes, habilidadesFaltantes, nivel } = coincidencia;
  return Number.isInteger(cantidadRequeridas) && cantidadRequeridas > 0 &&
    Number.isInteger(cantidadCoincidentes) && cantidadCoincidentes > 0 && cantidadCoincidentes <= cantidadRequeridas &&
    Array.isArray(habilidadesFaltantes) && habilidadesFaltantes.every(h => h && typeof h.codigo === "string" && typeof h.titulo === "string") &&
    habilidadesFaltantes.length === cantidadRequeridas - cantidadCoincidentes &&
    (nivel === "TOTAL" ? cantidadCoincidentes === cantidadRequeridas : cantidadCoincidentes < cantidadRequeridas);
};

export const proyectosService = {
  compatibles: async (colaboradorId, signal, query = "") => {
    const texto = query.trim();
    const proyectos = await request(`/proyectos/compatibles?colaboradorId=${encodeURIComponent(colaboradorId)}${texto ? `&q=${encodeURIComponent(texto)}` : ""}`, { signal });
    if (!Array.isArray(proyectos) || !proyectos.every(p => p && typeof p.id === "string" && typeof p.titulo === "string" && typeof p.descripcion === "string" && ["PUBLICADO", "CERRADO"].includes(p.estado) && Array.isArray(p.perfiles) && p.perfiles.every(perfil => perfil && typeof perfil.id === "string" && Array.isArray(perfil.habilidadesRequeridas) && perfil.habilidadesRequeridas.every(codigo => typeof codigo === "string") && Array.isArray(perfil.postulacionesAceptadas)))) throw new Error("El servidor no devolvió proyectos compatibles en un formato válido.");
    if (!proyectos.every(p => p.perfiles.every(coincidenciaValida) && p.perfiles.some(perfil => perfil.coincidencia !== null))) throw new Error("El servidor no devolvió proyectos compatibles en un formato válido.");
    return proyectos;
  },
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
