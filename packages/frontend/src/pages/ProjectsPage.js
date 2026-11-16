import React, { useCallback, useEffect, useMemo } from "react";
import PropTypes from "prop-types";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { proyectosService } from "../services/proyectos";
import { colaboradoresService } from "../services/colaboradores";
import { useResource } from "../hooks/useResource";
import { useActor } from "../hooks/useActor";
import { Badge, Check, Empty, Field, Notice, PageHeader, Resource, Skills, isSearchOpen } from "../components/UI";
import { useDebouncedValue } from "../hooks/useDebounce";
import ProjectFilters, { emptyProjectFilters } from "../components/ProjectFilters";
import ProfileCarousel from "../components/ProfileCarousel";
import Pagination from "../components/Pagination";

export const PROYECTOS_POR_PAGINA = 6;

// Valores que el catálogo acepta en la URL; coinciden con los del backend.
const valoresValidos = {
  modalidad: ["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"],
  orden: ["recientes", "antiguos"],
  abiertos: ["0", "1"],
  compatibles: ["0", "1"],
};
const nombresFiltros = {
  habilidades: "Habilidades",
  modalidad: "Modalidad",
  orden: "Ordenar por",
  pagina: "Página",
  abiertos: "Con búsqueda abierta",
  compatibles: "Compatibles conmigo",
};
const esValorValido = (clave, valor) =>
  clave === "pagina" ? /^[1-9]\d*$/.test(valor) : valoresValidos[clave].includes(valor);

// Quita de la URL los filtros con valores que el backend rechazaría (por ejemplo, alguien
// la editó a mano). Así la página muestra resultados en lugar de un error sin salida.
// Solo toca lo inválido: si todo está bien, devuelve la misma cadena.
export function limpiarFiltrosURL(search) {
  const params = new URLSearchParams(search);
  const descartados = [];
  for (const clave of ["modalidad", "orden", "pagina", "abiertos", "compatibles"]) {
    const valores = params.getAll(clave);
    if (!valores.length || (valores.length === 1 && esValorValido(clave, valores[0]))) continue;
    params.delete(clave);
    descartados.push(nombresFiltros[clave]);
  }
  // Las habilidades desconocidas no rompen la consulta (solo no coinciden), pero una vacía sí.
  const habilidades = params.getAll("habilidades");
  const conCodigo = habilidades.filter(codigo => codigo.trim());
  if (conCodigo.length !== habilidades.length) {
    params.delete("habilidades");
    conCodigo.forEach(codigo => params.append("habilidades", codigo));
    descartados.push(nombresFiltros.habilidades);
  }
  return { search: descartados.length ? params.toString() : search, descartados };
}

// Valores que el catálogo acepta en la URL; coinciden con los del backend.
const valoresValidos = {
  modalidad: ["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"],
  orden: ["recientes", "antiguos"],
  abiertos: ["0", "1"],
  compatibles: ["0", "1"],
};
const nombresFiltros = {
  habilidades: "Habilidades",
  modalidad: "Modalidad",
  orden: "Ordenar por",
  pagina: "Página",
  abiertos: "Con búsqueda abierta",
  compatibles: "Compatibles conmigo",
};
const esValorValido = (clave, valor) =>
  clave === "pagina" ? /^[1-9]\d*$/.test(valor) : valoresValidos[clave].includes(valor);

// Quita de la URL los filtros con valores que el backend rechazaría (por ejemplo, alguien
// la editó a mano). Así la página muestra resultados en lugar de un error sin salida.
// Solo toca lo inválido: si todo está bien, devuelve la misma cadena.
export function limpiarFiltrosURL(search) {
  const params = new URLSearchParams(search);
  const descartados = [];
  for (const clave of ["modalidad", "orden", "pagina", "abiertos", "compatibles"]) {
    const valores = params.getAll(clave);
    if (!valores.length || (valores.length === 1 && esValorValido(clave, valores[0]))) continue;
    params.delete(clave);
    descartados.push(nombresFiltros[clave]);
  }
  // Las habilidades desconocidas no rompen la consulta (solo no coinciden), pero una vacía sí.
  const habilidades = params.getAll("habilidades");
  const conCodigo = habilidades.filter(codigo => codigo.trim());
  if (conCodigo.length !== habilidades.length) {
    params.delete("habilidades");
    conCodigo.forEach(codigo => params.append("habilidades", codigo));
    descartados.push(nombresFiltros.habilidades);
  }
  return { search: descartados.length ? params.toString() : search, descartados };
}

export function ProjectCard({ project, index = 0, returnTo, basePath = "/proyectos", showProfiles = true, personalized = false, onlyCompatible = false }) {
  const skills = [...new Set(project.perfiles.flatMap(p => p.habilidadesRequeridas))];
  return (
    <article className="project-card">
      <div className={`project-art art-${index % 4}`} aria-hidden="true">
        <span>{["↗", "✳", "⌘", "◎"][index % 4]}</span>
        <div className="art-grid" />
      </div>
      <div className="project-card-body">
        <div className="card-meta">
          <span className="card-meta-name" title={project.colectivo}>{project.colectivo}</span>
          <Badge tone={isSearchOpen(project) ? "green" : ""}>{isSearchOpen(project) ? "Búsqueda abierta" : "Sin búsqueda"}</Badge>
        </div>
        <h2 className="clamp-title" title={project.titulo}>
          <Link to={`${basePath}/${project.id}`} state={returnTo ? { returnTo } : undefined}>
            {project.titulo}
          </Link>
        </h2>
        <p className="clamp">{project.descripcion}</p>
        <Skills skills={skills.slice(0, 4)} />
        {showProfiles && (
          <ProfileCarousel
            projectTitle={project.titulo}
            personalized={personalized}
            profiles={project.perfiles.filter(perfil => (!onlyCompatible || perfil.coincidencia) && (!project.perfilesCoincidentes || project.perfilesCoincidentes.includes(perfil.id)))}
          />
        )}
        <div className="card-bottom">
          <span>
            {project.perfiles.length} perfiles · {project.perfiles.reduce((sum, p) => sum + (p.postulacionesAceptadas?.length || 0), 0)} participaciones
          </span>
          <Link to={`${basePath}/${project.id}`} state={returnTo ? { returnTo } : undefined} aria-label={`Ver proyecto ${project.titulo}`}>
            ↗
          </Link>
        </div>
      </div>
    </article>
  );
}
ProjectCard.propTypes = {
  project: PropTypes.object.isRequired,
  index: PropTypes.number,
  returnTo: PropTypes.string,
  basePath: PropTypes.string,
  showProfiles: PropTypes.bool,
  personalized: PropTypes.bool,
  onlyCompatible: PropTypes.bool,
};

export default function ProjectsPage({ ownOnly = false }) {
  const { actor, isOrganization, isCollaborator, canManageProject } = useActor();
  const colectivoId = ownOnly && actor?.tipo === "colectivo" ? actor.id : null;
  const [urlParams, setParams] = useSearchParams();
  const location = useLocation();
  const crudo = urlParams.toString();
  // La pantalla trabaja siempre con los filtros ya limpios, así nunca consulta con valores inválidos.
  const limpieza = useMemo(() => (ownOnly ? { search: crudo, descartados: [] } : limpiarFiltrosURL(crudo)), [ownOnly, crudo]);
  const search = limpieza.search;
  const params = useMemo(() => new URLSearchParams(search), [search]);
  // replace: la URL inválida no queda en el historial, así "atrás" no vuelve a ella.
  useEffect(() => {
    if (search === crudo) return;
    setParams(new URLSearchParams(search), { replace: true });
    toast("Ignoramos filtros que no son válidos.", {
      id: "filtros-invalidos",
      description: `Revisá: ${limpieza.descartados.join(", ")}.`,
    });
  }, [search, crudo, limpieza, setParams]);
  const query = params.get("q") || "";
  const ownQuery = useDebouncedValue(ownOnly ? query : "", 400);
  const applied = useMemo(() => {
    const current = new URLSearchParams(search);
    return { ...emptyProjectFilters, q: current.get("q") || "", habilidades: [...new Set(current.getAll("habilidades"))].sort(), modalidad: current.get("modalidad") || "", orden: current.get("orden") || "recientes", abiertos: current.get("abiertos") === "1", compatibles: !!isCollaborator && current.get("compatibles") === "1" };
  }, [search, isCollaborator]);
  const debouncedQuery = ownOnly ? ownQuery : query;
  // Mis proyectos no se pagina: el endpoint del colectivo devuelve todos sus proyectos.
  const pagina = ownOnly ? 1 : Math.max(1, Number.parseInt(params.get("pagina"), 10) || 1);
  const filtros = useMemo(() => (ownOnly ? null : { habilidades: applied.habilidades, modalidad: applied.modalidad, orden: applied.orden, abiertos: applied.abiertos, pagina, limite: PROYECTOS_POR_PAGINA }), [ownOnly, applied, pagina]);
  const onlyOpen = params.get("abiertos") === "1";
  const colaboradorId = !ownOnly && actor?.tipo === "colaboradora" ? actor.id : null;
  const compatibleId = colaboradorId && params.get("compatibles") === "1" ? colaboradorId : null;
  const scope = JSON.stringify([ownOnly, colectivoId, colaboradorId, compatibleId, debouncedQuery, ownOnly ? null : filtros]);
  const projects = useResource(
    useCallback(
      async signal => {
        if (ownOnly) {
          const items = colectivoId ? await proyectosService.listarPorColectivo(colectivoId, signal, debouncedQuery) : [];
          return { items, total: items.length, totalPaginas: 1, sinHabilidades: false, scope };
        }
        let resultado;
        if (compatibleId) {
          const person = await colaboradoresService.obtener(compatibleId, signal);
          if (signal.aborted) throw new DOMException("La consulta ya no está activa.", "AbortError");
          if (!person.habilidades.length) return { items: [], total: 0, totalPaginas: 0, sinHabilidades: true, scope };
          resultado = await proyectosService.compatibles(compatibleId, signal, debouncedQuery, filtros);
        } else {
          const contexto = colaboradorId ? { ...filtros, colaboradorId } : filtros;
          resultado = debouncedQuery.trim() ? await proyectosService.buscar(debouncedQuery, signal, contexto) : await proyectosService.listar(signal, contexto);
        }
        const { items, total, totalPaginas } = resultado;
        return { items, total, totalPaginas, sinHabilidades: false, scope };
      },
      [ownOnly, colectivoId, colaboradorId, compatibleId, debouncedQuery, filtros, scope],
    ),
  );
  const resource = projects.data && projects.data.scope !== scope ? { ...projects, data: null, loading: true } : projects;
  // En el catálogo, apertura y demás filtros ya los aplica el backend: filtrar acá desarmaría las páginas.
  const filtered = (resource.data?.items || []).filter(p => !ownOnly || (canManageProject(p) && (!onlyOpen || isSearchOpen(p))));
  const total = ownOnly ? filtered.length : (resource.data?.total ?? 0);
  const totalPaginas = resource.data?.totalPaginas ?? 0;
  // Una página posterior a la última (por ejemplo, un enlace viejo después de que el catálogo se achicó) lleva a la última.
  const fueraDeRango = !ownOnly && !resource.loading && !resource.error && !!resource.data && !filtered.length && totalPaginas > 0 && pagina > totalPaginas;

  const changeURL = (key, value) => {
    setParams(
      current => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };

  const setPage = useCallback(
    (numero, options) => {
      setParams(current => {
        const next = new URLSearchParams(current);
        if (numero > 1) next.set("pagina", String(numero));
        else next.delete("pagina");
        return next;
      }, options);
    },
    [setParams],
  );

  const goToPage = numero => {
    setPage(numero);
    document.getElementById("projects-title")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  // replace: la página inexistente no queda en el historial, así "atrás" no vuelve a ella.
  useEffect(() => {
    if (fueraDeRango) setPage(totalPaginas, { replace: true });
  }, [fueraDeRango, totalPaginas, setPage]);

  const handleField = e => {
    changeURL("q", e.target.value);
  };

  const searchProjects = next => {
    const updated = new URLSearchParams(params);
    // Una búsqueda nueva siempre arranca en la primera página.
    ["q", "habilidades", "modalidad", "orden", "abiertos", "compatibles", "pagina"].forEach(key => updated.delete(key));
    if (next.q) updated.set("q", next.q);
    next.habilidades.forEach(codigo => updated.append("habilidades", codigo));
    if (next.modalidad) updated.set("modalidad", next.modalidad);
    updated.set("orden", next.orden);
    if (next.abiertos) updated.set("abiertos", "1");
    if (next.compatibles && isCollaborator) updated.set("compatibles", "1");
    if (updated.toString() === search) projects.reload();
    else setParams(updated);
  };

  return (
    <>
      {ownOnly && (
        <>
          <PageHeader
            title="Mis proyectos"
            eyebrow={actor?.nombre}
            action={
              <Link className="button" to="/mis-proyectos/nuevo">
                + Crear proyecto
              </Link>
            }
          >
            Seguí los proyectos de tu colectivo y construí tu próximo equipo.
          </PageHeader>
          <section className="hero">
            <div>
              <p className="eyebrow">{actor ? `TU ESPACIO PARA ${isOrganization ? "CREAR EQUIPO" : "COLABORAR"}` : "EL PRÓXIMO CAMBIO EMPIEZA CON VOS"}</p>
              <h1>
                Tu código.
                <br />
                Un impacto <em>real.</em>
              </h1>
              <p>
                {isOrganization ? "Conectá tu causa con personas que quieran aportar." : "Conectá tus habilidades con proyectos que importan."}
                <br />
                Construyamos algo mejor, en comunidad.
              </p>
              <Link className="button lime" to={isOrganization ? "/mis-proyectos/nuevo" : isCollaborator ? "/proyectos" : "/registro"}>
                {isOrganization ? "Publicar un proyecto" : isCollaborator ? "Explorar proyectos" : "Quiero ser parte"} <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="hero-star">✳</div>
              <span className="floating-chip chip-one">&lt; ideas con propósito /&gt;</span>
              <span className="floating-chip chip-two">+ colaboración</span>
            </div>
          </section>
        </>
      )}
      <section aria-labelledby="projects-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{ownOnly ? "IMPULSADOS POR TU COLECTIVO" : "ENCONTRÁ TU PRÓXIMO DESAFÍO"}</p>
            <h2 id="projects-title">{ownOnly ? "Tus proyectos publicados" : "Proyectos que nos mueven"}</h2>
          </div>
        </div>
        {ownOnly ? (
          <div className="filters">
            <Field label="Buscar proyectos" placeholder="Nombre, causa o habilidad…" type="search" value={query} onChange={handleField} />
            <Check label="Con búsqueda abierta" checked={onlyOpen} onChange={e => changeURL("abiertos", e.target.checked ? "1" : "")} />
            {!ownOnly && actor?.tipo === "colaboradora" && <Check label="Compatibles conmigo" checked={!!compatibleId} onChange={e => changeURL("compatibles", e.target.checked ? "1" : "")} />}
            {(query || onlyOpen || compatibleId) && (
              <button
                className="text-button"
                onClick={() =>
                  setParams(
                    current => {
                      const next = new URLSearchParams(current);
                      ["q", "abiertos", "compatibles"].forEach(key => next.delete(key));
                      return next;
                    },
                    { replace: true },
                  )
                }
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <ProjectFilters key={actor?.id || "publico"} applied={applied} onSearch={searchProjects} isCollaborator={isCollaborator} isOrganization={isOrganization} loading={resource.loading} />
        )}
        {compatibleId && <Notice>Estos proyectos tienen al menos un perfil con habilidades requeridas que coinciden con las tuyas. Combiná con “Con búsqueda abierta” para ver los que reciben postulaciones.</Notice>}
        <Resource resource={fueraDeRango ? { ...resource, loading: true } : resource}>
          <p className="result-count" aria-live="polite">
            {total} proyectos {ownOnly ? "de tu colectivo" : "para explorar"}
          </p>
          {filtered?.length ? (
            <>
              <div className="project-grid">
                {filtered.map((p, index) => (
                  <ProjectCard project={p} index={index} key={p.id} returnTo={location.pathname + location.search} basePath={ownOnly ? "/mis-proyectos" : "/proyectos"} showProfiles={!ownOnly} personalized={!!colaboradorId} onlyCompatible={!!compatibleId} />
                ))}
              </div>
              {!ownOnly && <Pagination pagina={pagina} totalPaginas={totalPaginas} onChange={goToPage} label="Páginas de proyectos" />}
            </>
          ) : (
            <Empty
              title={resource.data?.sinHabilidades ? "Agregá tus habilidades para encontrar proyectos compatibles" : ownOnly ? "Tu próximo proyecto empieza acá" : "Todo gran proyecto empieza con una idea"}
              action={
                resource.data?.sinHabilidades ? (
                  <Link className="button secondary" to="/mi-perfil">
                    Editar mis habilidades
                  </Link>
                ) : ownOnly && !query && !onlyOpen ? (
                  <Link className="button" to="/mis-proyectos/nuevo">
                    Crear mi primer proyecto
                  </Link>
                ) : undefined
              }
            >
              {resource.data?.sinHabilidades ? "Tu perfil todavía no tiene habilidades cargadas. Podés agregarlas en Mi perfil o desactivar este filtro y presionar Buscar para explorar todos los proyectos." : query || onlyOpen || compatibleId || applied.habilidades.length || applied.modalidad ? "No hay coincidencias. Probá ajustar los filtros." : ownOnly ? "Publicá una idea e invitá a la comunidad a construirla." : "Todavía no hay proyectos publicados para explorar."}
            </Empty>
          )}
        </Resource>
      </section>
    </>
  );
}
ProjectsPage.propTypes = { ownOnly: PropTypes.bool };
