import React, { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Link, useSearchParams } from "react-router-dom";
import { proyectosService } from "../services/api";
import { useResource } from "../hooks/useResource";
import { useActor } from "../hooks/useActor";
import {
  Badge,
  Check,
  Empty,
  Field,
  PageHeader,
  Resource,
  Skills,
  isSearchOpen,
} from "../components/UI";

export function ProjectCard({ project, index = 0 }) {
  const skills = [
    ...new Set(project.perfiles.flatMap((p) => p.habilidadesRequeridas)),
  ];
  return (
    <article className="project-card">
      <div className={`project-art art-${index % 4}`} aria-hidden="true">
        <span>{["↗", "✳", "⌘", "◎"][index % 4]}</span>
        <div className="art-grid" />
      </div>
      <div className="project-card-body">
        <div className="card-meta">
          <span>{project.colectivo}</span>
          <Badge tone={isSearchOpen(project) ? "green" : ""}>
            {isSearchOpen(project) ? "Búsqueda abierta" : "Sin búsqueda"}
          </Badge>
        </div>
        <h2>
          <Link to={`/proyectos/${project.id}`}>{project.titulo}</Link>
        </h2>
        <p className="clamp">{project.descripcion}</p>
        <Skills skills={skills.slice(0, 4)} />
        <div className="card-bottom">
          <span>
            {project.perfiles.length} perfiles ·{" "}
            {project.perfiles.reduce(
              (sum, p) => sum + (p.postulacionesAceptadas?.length || 0),
              0,
            )}{" "}
            participaciones
          </span>
          <Link
            to={`/proyectos/${project.id}`}
            aria-label={`Ver proyecto ${project.titulo}`}
          >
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
};

export default function ProjectsPage({ ownOnly = false }) {
  const { actor, isOrganization, isCollaborator, canManageProject } =
    useActor();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const compatible = isCollaborator && params.get("compatibles") === "1";
  const [onlyOpen, setOnlyOpen] = useState(false);
  const projects = useResource(
    useCallback(
      (signal) =>
        compatible && actor?.tipo === "colaboradora"
          ? proyectosService.compatibles(actor.id, signal)
          : proyectosService.listar(signal),
      [compatible, actor],
    ),
  );
  const filtered = (projects.data || []).filter(
    (p) =>
      (!ownOnly || canManageProject(p)) &&
      (!onlyOpen || isSearchOpen(p)) &&
      `${p.titulo} ${p.descripcion} ${p.colectivo} ${p.perfiles.flatMap((x) => x.habilidadesRequeridas).join(" ")}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  return (
    <>
      {ownOnly ? (
        <PageHeader
          title="Mis proyectos"
          eyebrow={actor?.nombre}
          action={
            <Link className="button" to="/proyectos/nuevo">
              + Crear proyecto
            </Link>
          }
        >
          Seguí los proyectos de tu organización y construí tu próximo equipo.
        </PageHeader>
      ) : (
        <section className="hero">
          <div>
            <p className="eyebrow">
              {actor
                ? `TU ESPACIO PARA ${isOrganization ? "CREAR EQUIPO" : "COLABORAR"}`
                : "EL PRÓXIMO CAMBIO EMPIEZA CON VOS"}
            </p>
            <h1>
              Tu código.
              <br />
              Un impacto <em>real.</em>
            </h1>
            <p>
              {isOrganization
                ? "Conectá tu causa con personas que quieran aportar."
                : "Conectá tus habilidades con proyectos que importan."}
              <br />
              Construyamos algo mejor, en comunidad.
            </p>
            <Link
              className="button lime"
              to={
                isOrganization
                  ? "/proyectos/nuevo"
                  : isCollaborator
                    ? "/proyectos?compatibles=1"
                    : "/registro"
              }
            >
              {isOrganization
                ? "Publicar un proyecto"
                : isCollaborator
                  ? "Encontrar proyectos para mí"
                  : "Quiero ser parte"}{" "}
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="hero-star">✳</div>
            <span className="floating-chip chip-one">
              &lt; ideas con propósito /&gt;
            </span>
            <span className="floating-chip chip-two">+ colaboración</span>
          </div>
        </section>
      )}
      <section aria-labelledby="projects-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              {ownOnly
                ? "IMPULSADOS POR TU ORGANIZACIÓN"
                : "ENCONTRÁ TU PRÓXIMO DESAFÍO"}
            </p>
            <h2 id="projects-title">
              {ownOnly
                ? "Tus proyectos publicados"
                : "Proyectos que nos mueven"}
            </h2>
          </div>
          {isOrganization && !ownOnly && (
            <Link className="button secondary" to="/proyectos/nuevo">
              + Crear proyecto
            </Link>
          )}
        </div>
        <div className="filters">
          <Field
            label="Buscar proyectos"
            placeholder="Nombre, causa o habilidad…"
            type="search"
            value={query}
            onChange={(e) =>
              setParams(
                (current) => {
                  const next = new URLSearchParams(current);
                  if (e.target.value) next.set("q", e.target.value);
                  else next.delete("q");
                  return next;
                },
                {
                  replace: true,
                },
              )
            }
          />
          <Check
            label="Con búsqueda abierta"
            checked={onlyOpen}
            onChange={(e) => setOnlyOpen(e.target.checked)}
          />
          {actor?.tipo === "colaboradora" && (
            <Check
              label="Compatibles conmigo"
              checked={compatible}
              onChange={(e) =>
                setParams((current) => {
                  const next = new URLSearchParams(current);
                  if (e.target.checked) next.set("compatibles", "1");
                  else next.delete("compatibles");
                  return next;
                })
              }
            />
          )}
        </div>
        <Resource resource={projects}>
          <p className="result-count" aria-live="polite">
            {filtered.length} proyectos{" "}
            {ownOnly ? "de tu organización" : "para explorar"}
          </p>
          {filtered.length ? (
            <div className="project-grid">
              {filtered.map((p, index) => (
                <ProjectCard project={p} index={index} key={p.id} />
              ))}
            </div>
          ) : (
            <Empty
              title={
                ownOnly
                  ? "Tu próximo proyecto empieza acá"
                  : "Todo gran proyecto empieza con una idea"
              }
              action={
                ownOnly && !query && !onlyOpen ? (
                  <Link className="button" to="/proyectos/nuevo">
                    Crear mi primer proyecto
                  </Link>
                ) : undefined
              }
            >
              {query || onlyOpen || compatible
                ? "No hay coincidencias. Probá ajustar los filtros."
                : ownOnly
                  ? "Publicá una idea e invitá a la comunidad a construirla."
                  : "Todavía no hay proyectos publicados para explorar."}
            </Empty>
          )}
        </Resource>
      </section>
    </>
  );
}
ProjectsPage.propTypes = { ownOnly: PropTypes.bool };
