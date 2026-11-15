import { request } from "./http";
import { validarPersonas } from "./colaboradores";

const perfilPublicoValido = perfil => perfil &&
  (perfil.cuposDisponibles === null || (Number.isInteger(perfil.cuposDisponibles) && perfil.cuposDisponibles >= 0)) &&
  Array.isArray(perfil.postulacionesAceptadas) && perfil.postulacionesAceptadas.every(p => {
    if (!p || p.estado !== "ACEPTADA") return false;
    if (p.esAnonima === true) return p.personaId === null && p.personaPublica === null;
    return p.esAnonima === false && typeof p.personaId === "string" && p.personaPublica &&
      p.personaPublica.id === p.personaId && (p.personaPublica.nombreFantasia === null || typeof p.personaPublica.nombreFantasia === "string");
  });

const esCoincidenciaValida = coincidencia => {
  if (coincidencia === null) return true;
  if (!coincidencia || !["TOTAL", "PARCIAL"].includes(coincidencia.nivel)) return false;
  const { cantidadRequeridas, cantidadCoincidentes, habilidadesFaltantes, nivel } = coincidencia;
  return Number.isInteger(cantidadRequeridas) && cantidadRequeridas > 0 &&
    Number.isInteger(cantidadCoincidentes) && cantidadCoincidentes > 0 && cantidadCoincidentes <= cantidadRequeridas &&
    Array.isArray(habilidadesFaltantes) && habilidadesFaltantes.every(h => h && typeof h.codigo === "string" && typeof h.titulo === "string") &&
    habilidadesFaltantes.length === cantidadRequeridas - cantidadCoincidentes &&
    (nivel === "TOTAL" ? cantidadCoincidentes === cantidadRequeridas : cantidadCoincidentes < cantidadRequeridas);
};

const coincidenciaValida = perfil => typeof perfil.nombre === "string" && esCoincidenciaValida(perfil.coincidencia);

function validarPersonasCompatibles(personas) {
  validarPersonas(personas);
  const habilidadesValidas = lista => Array.isArray(lista) && lista.every(h => h && typeof h.codigo === "string" && typeof h.titulo === "string") && new Set(lista.map(h => h.codigo)).size === lista.length;
  if (!personas.every(persona => {
    const c = persona.coincidencia;
    return c && esCoincidenciaValida(c) && habilidadesValidas(c.habilidadesCoincidentes) &&
      c.habilidadesCoincidentes.length === c.cantidadCoincidentes && habilidadesValidas(c.habilidadesFaltantes) &&
      habilidadesValidas(c.habilidadesOpcionalesCoincidentes) &&
      Number.isInteger(c.cantidadOpcionalesCoincidentes) && c.cantidadOpcionalesCoincidentes >= 0 &&
      c.habilidadesOpcionalesCoincidentes.length === c.cantidadOpcionalesCoincidentes;
  })) throw new Error("El servidor no devolvió la compatibilidad de las personas en un formato válido.");
  return personas;
}

const perfilResumenValido = perfil => perfil && typeof perfil.id === "string" &&
  typeof perfil.nombre === "string" && Number.isInteger(perfil.cantidadHoras) && perfil.cantidadHoras > 0 &&
  ["HORAS_TOTALES", "HORAS_SEMANALES", "HORAS_MENSUALES"].includes(perfil.unidadCompromiso) &&
  Array.isArray(perfil.habilidadesRequeridas) && perfil.habilidadesRequeridas.every(h => typeof h === "string") &&
  Array.isArray(perfil.modalidadesColaboracion) && perfil.modalidadesColaboracion.length > 0 &&
  perfil.modalidadesColaboracion.every(m => ["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"].includes(m)) &&
  perfilPublicoValido(perfil);

const perfilesCoincidentesValidos = proyecto => proyecto.perfilesCoincidentes === undefined ||
  (Array.isArray(proyecto.perfilesCoincidentes) &&
    new Set(proyecto.perfilesCoincidentes).size === proyecto.perfilesCoincidentes.length &&
    proyecto.perfilesCoincidentes.every(id => typeof id === "string" && proyecto.perfiles.some(perfil => perfil.id === id)));

const validarResultados = (proyectos, personalized, message) => {
  if (!Array.isArray(proyectos) || !proyectos.every(proyecto => proyecto && typeof proyecto.id === "string" &&
    typeof proyecto.titulo === "string" && typeof proyecto.descripcion === "string" &&
    Array.isArray(proyecto.perfiles) && proyecto.perfiles.every(perfil => perfilResumenValido(perfil) && (!personalized || coincidenciaValida(perfil))) &&
    perfilesCoincidentesValidos(proyecto))) {
    throw new Error(message);
  }
  return proyectos;
};

const filtrosQuery = filtros => {
  const params = new URLSearchParams();
  (filtros.habilidades || []).forEach(codigo => params.append("habilidades", codigo));
  if (filtros.modalidad) params.set("modalidad", filtros.modalidad);
  if (filtros.orden) params.set("orden", filtros.orden);
  if (filtros.abiertos) params.set("abiertos", "1");
  if (filtros.pagina) {
    params.set("pagina", String(filtros.pagina));
    if (filtros.limite) params.set("limite", String(filtros.limite));
  }
  if (filtros.colaboradorId) params.set("colaboradorId", filtros.colaboradorId);
  return params.toString();
};

// Con filtros.pagina el backend responde { items, total, pagina, limite, totalPaginas }; sin ella, el array completo.
const leerPagina = (respuesta, filtros, message) => {
  if (!filtros.pagina) return { items: respuesta };
  const numeros = respuesta && [respuesta.total, respuesta.pagina, respuesta.limite, respuesta.totalPaginas];
  if (!numeros || !Array.isArray(respuesta.items) || !numeros.every(n => Number.isInteger(n) && n >= 0) ||
    respuesta.pagina !== filtros.pagina || respuesta.items.length > respuesta.limite) throw new Error(message);
  return respuesta;
};

export const proyectosService = {
  compatibles: async (colaboradorId, signal, query = "", filtros = {}) => {
    const texto = query.trim();
    const adicionales = filtrosQuery(filtros);
    const respuesta = await request(`/proyectos/compatibles?colaboradorId=${encodeURIComponent(colaboradorId)}${texto ? `&q=${encodeURIComponent(texto)}` : ""}${adicionales ? `&${adicionales}` : ""}`, { signal });
    const mensaje = "El servidor no devolvió proyectos compatibles en un formato válido.";
    const pagina = leerPagina(respuesta, filtros, mensaje);
    const proyectos = pagina.items;
    validarResultados(proyectos, true, "El servidor no devolvió proyectos compatibles en un formato válido.");
    if (!Array.isArray(proyectos) || !proyectos.every(p => p && typeof p.id === "string" && typeof p.titulo === "string" && typeof p.descripcion === "string" && ["PUBLICADO", "CERRADO"].includes(p.estado) && Array.isArray(p.perfiles) && p.perfiles.every(perfil => perfil && typeof perfil.id === "string" && Array.isArray(perfil.habilidadesRequeridas) && perfil.habilidadesRequeridas.every(codigo => typeof codigo === "string") && Array.isArray(perfil.postulacionesAceptadas)))) throw new Error("El servidor no devolvió proyectos compatibles en un formato válido.");
    if (!proyectos.every(p => p.perfiles.every(coincidenciaValida) && p.perfiles.some(perfil => perfil.coincidencia !== null))) throw new Error("El servidor no devolvió proyectos compatibles en un formato válido.");
    if (!proyectos.every(p => p.perfiles.every(perfilPublicoValido))) throw new Error("El servidor no devolvió proyectos compatibles en un formato válido.");
    if (!proyectos.every(p => p.perfilesCoincidentes === undefined || (Array.isArray(p.perfilesCoincidentes) && p.perfilesCoincidentes.length > 0 && p.perfilesCoincidentes.every(id => typeof id === "string" && p.perfiles.some(perfil => perfil.id === id && perfil.coincidencia))))) throw new Error("El servidor no devolvió proyectos compatibles en un formato válido.");
    return filtros.pagina ? pagina : proyectos;
  },
  crearPerfil: (proyectoId, body) => request(`/proyectos/${encodeURIComponent(proyectoId)}/perfiles`, { method: "POST", body }),
  actualizarPerfil: (proyectoId, perfilId, body) => request(`/proyectos/${encodeURIComponent(proyectoId)}/perfiles/${encodeURIComponent(perfilId)}`, { method: "PATCH", body }),
  eliminarPerfil: (proyectoId, perfilId) => request(`/proyectos/${encodeURIComponent(proyectoId)}/perfiles/${encodeURIComponent(perfilId)}`, { method: "DELETE" }),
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
    validarPersonasCompatibles(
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
      !Number.isInteger(proyecto.versionHitos) || proyecto.versionHitos < 0 ||
      !Array.isArray(proyecto.perfiles) ||
      !proyecto.perfiles.every(perfilPublicoValido) ||
      !Array.isArray(proyecto.hitos) ||
      !(
        proyecto.porcentajeAvance === null ||
        typeof proyecto.porcentajeAvance === "number"
      )
    )
      throw new Error("El servidor no devolvió un detalle de proyecto válido.");
    return proyecto;
  },
  guardarHitos: async (id, body) => {
    const proyecto = await request(`/proyectos/${encodeURIComponent(id)}/hitos`, { method: "PATCH", body });
    if (!proyecto || proyecto.id !== id || proyecto.versionHitos !== body.versionHitos + 1 ||
      !Array.isArray(proyecto.hitos) || !proyecto.hitos.every(h => h && typeof h.id === "string" && typeof h.descripcion === "string" && Number.isInteger(h.porcentajeConcrecion) && h.porcentajeConcrecion >= 1 && h.porcentajeConcrecion <= 100 && typeof h.fecha === "string") ||
      !proyecto.hitos.every((h, index) => index === 0 || proyecto.hitos[index - 1].porcentajeConcrecion < h.porcentajeConcrecion) ||
      new Set(proyecto.hitos.map(h => h.id)).size !== proyecto.hitos.length ||
      proyecto.porcentajeAvance !== (proyecto.hitos.at(-1)?.porcentajeConcrecion ?? null)) {
      throw new Error("El servidor no devolvió el historial guardado en un formato válido. Recargá el historial antes de volver a guardar.");
    }
    return proyecto;
  },
  listar: async (signal, filtros = {}) => {
    const parametros = filtrosQuery(filtros);
    const mensaje = "El servidor no devolvió un listado de proyectos válido.";
    const pagina = leerPagina(await request(`/proyectos${parametros ? `?${parametros}` : ""}`, { signal }), filtros, mensaje);
    validarResultados(pagina.items, !!filtros.colaboradorId, mensaje);
    return filtros.pagina ? pagina : pagina.items;
  },
  buscar: async (query, signal, filtros = {}) => {
    const adicionales = filtrosQuery(filtros);
    const mensaje = "El servidor no devolvió resultados de búsqueda válidos.";
    const pagina = leerPagina(await request(`/proyectos/buscador?q=${encodeURIComponent(query)}${adicionales ? `&${adicionales}` : ""}`, { signal }), filtros, mensaje);
    validarResultados(pagina.items, !!filtros.colaboradorId, mensaje);
    return filtros.pagina ? pagina : pagina.items;
  },
};
