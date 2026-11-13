import React, { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation, useParams } from "react-router-dom";
import { proyectosService } from "../services/proyectos";
import { useResource } from "../hooks/useResource";
import { useActor } from "../hooks/useActor";
import ProjectEditForm from "../components/ProjectEditForm";
import ApplicationForm from "../components/ApplicationForm";
import ShareProject from "../components/ShareProject";
import SocialProfiles from "../components/SocialProfiles";
import {
  Badge,
  Empty,
  Notice,
  ExternalLink,
  PageHeader,
  Resource,
  Skills,
  dateLabel,
  humanize,
  isSearchOpen,
} from "../components/UI";

function RoleCard({ profile, children }) {
  return (
    <article className="panel role-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {profile.cantidadHoras} {humanize(profile.unidadCompromiso)}
          </p>
          <h3>{profile.nombre}</h3>
        </div>
        <Badge tone="purple">
          {profile.postulacionesAceptadas.length}
          {` / ${profile.limiteColaboraciones ?? "sin límite"}`} ocupantes
        </Badge>
      </div>
      <p>{profile.descripcion}</p>
      <Skills skills={profile.habilidadesRequeridas} />
      {profile.habilidadesOpcionales.length > 0 && (
        <div className="optional-skills">
          <small>También suma</small>
          <Skills skills={profile.habilidadesOpcionales} />
        </div>
      )}
      <p className="muted">
        {profile.modalidadesColaboracion.map(humanize).join(" · ")}
      </p>
      <div className="occupants">
        <h4>Personas en este rol</h4>
        {profile.postulacionesAceptadas.length ? (
          <ul>
            {profile.postulacionesAceptadas.map((p) => (
              <li key={p.id}>
                {p.personaId
                  ? `Participante · ${p.personaId.slice(0, 8)}`
                  : "Participación anónima"}
              </li>
            ))}
          </ul>
        ) : (
          <p>El equipo todavía está por formarse.</p>
        )}
      </div>
      {children}
    </article>
  );
}
RoleCard.propTypes = { profile: PropTypes.object.isRequired, children: PropTypes.node };

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { actor, canManageProject } = useActor();
  const [editing, setEditing] = useState(null);
  const [savedProjectId, setSavedProjectId] = useState(null);
  const location = useLocation();
  const requestedReturn = location.state?.returnTo;
  const returnTo = typeof requestedReturn === "string" && /^\/(proyectos|mis-proyectos)(\?|$)/.test(requestedReturn) ? requestedReturn : "/proyectos";
  const advance = location.pathname.endsWith("/avance");
  const resource = useResource(
    useCallback((signal) => proyectosService.obtener(id, signal), [id]),
  );
  const project = resource.data;
  return (
    <>
      <Link to={returnTo} className="back-link">
        {returnTo.startsWith("/mis-proyectos") ? "← Mis proyectos" : "← Explorar proyectos"}
      </Link>
      {savedProjectId === id && (
        <Notice kind="success">Proyecto actualizado.</Notice>
      )}
      <Resource resource={resource}>
        {project && (
          <>
            <PageHeader
              eyebrow={project.colectivo}
              title={project.titulo}
              action={
                <Badge tone={isSearchOpen(project) ? "green" : ""}>
                  {isSearchOpen(project)
                    ? "Búsqueda abierta"
                    : project.estado === "CERRADO"
                      ? "Proyecto cerrado"
                      : "Búsqueda cerrada"}
                </Badge>
              }
            >
              {project.descripcion}
            </PageHeader>
            <ShareProject project={project} />
            <SocialProfiles redesSociales={project.redesSociales || []} />
            <nav className="tabs" aria-label="Secciones del proyecto">
              <Link
                aria-current={!advance ? "page" : undefined}
                to={`/proyectos/${id}`}
                state={{ returnTo }}
              >
                Sobre el proyecto
              </Link>
              <Link
                aria-current={advance ? "page" : undefined}
                to={`/proyectos/${id}/avance`}
                state={{ returnTo }}
              >
                Avance y resultados
              </Link>
            </nav>
            {canManageProject(project) && editing === project.id && (
              <ProjectEditForm
                key={`${project.id}:${actor.id}`}
                project={project}
                onCancel={() => setEditing(null)}
                onSaved={() => {
                  setEditing(null);
                  setSavedProjectId(project.id);
                  resource.reload();
                }}
              />
            )}
            <div className="detail-grid">
              <div>
                {advance ? (
                  <section className="panel">
                    <h2>Los pasos que nos acercan al cambio</h2>
                    {project.porcentajeAvance !== null && (
                      <div className="progress-placeholder">
                        <strong>{project.porcentajeAvance}% completado</strong>
                        <p>Porcentaje registrado en el último hito.</p>
                        <progress
                          aria-label="Avance del proyecto"
                          value={project.porcentajeAvance}
                          max="100"
                        />
                      </div>
                    )}
                    <h3>Historial de hitos</h3>
                    {project.hitos.length ? (
                      <ul className="record-list">
                        {project.hitos.map((hito) => (
                          <li key={hito.id}>
                            <p>{hito.descripcion}</p>
                            <small>
                              <time dateTime={hito.fecha}>
                                {dateLabel(hito.fecha)}
                              </time>
                              {" · "}
                              {hito.porcentajeConcrecion}% de concreción
                            </small>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>Sin avances registrados.</p>
                    )}
                    <div className="link-cards">
                      <ExternalLink href={project.enlaceCodigoFuente}>
                        Ver repositorio
                      </ExternalLink>
                      <ExternalLink
                        href={project.enlaceSistemaEnFuncionamiento}
                      >
                        Visitar sistema en producción
                      </ExternalLink>
                    </div>
                  </section>
                ) : (
                  <>
                    <div className="section-heading">
                      <h2>Un equipo, muchas formas de aportar</h2>
                      <Badge>{project.perfiles.length} perfiles</Badge>
                    </div>
                    {project.perfiles.length ? (
                      project.perfiles.map((profile) => (
                        <RoleCard key={profile.id} profile={profile}>
                          {actor?.tipo === "colaboradora" && (
                            isSearchOpen(project) ? (
                              <ApplicationForm
                                key={`${project.id}:${profile.id}:${actor.id}`}
                                personaId={actor.id}
                                projectId={project.id}
                                profile={profile}
                              />
                            ) : <p className="muted">La búsqueda está cerrada. No se reciben nuevas postulaciones.</p>
                          )}
                        </RoleCard>
                      ))
                    ) : (
                      <Empty title="El equipo se está definiendo">
                        Todavía no hay perfiles publicados para este proyecto.
                      </Empty>
                    )}
                  </>
                )}
              </div>
              <aside className="panel project-summary">
                <h2>El proyecto, de un vistazo</h2>
                <dl>
                  <dt>Colectivo</dt>
                  <dd>{project.colectivo}</dd>
                  <dt>Estado</dt>
                  <dd>{humanize(project.estado)}</dd>
                  <dt>Fecha de publicación</dt>
                  <dd>{dateLabel(project.fechaAlta)}</dd>
                  {project.fechaCierre && (
                    <>
                      <dt>Fecha de cierre</dt>
                      <dd>{dateLabel(project.fechaCierre)}</dd>
                    </>
                  )}
                  <dt>Fecha límite</dt>
                  <dd>{dateLabel(project.fechaLimite)}</dd>
                  <dt>Fin de la búsqueda</dt>
                  <dd>
                    {project.busquedaAbiertaHasta
                      ? dateLabel(project.busquedaAbiertaHasta)
                      : "Sin vencimiento"}
                  </dd>
                </dl>
                <ExternalLink href={project.enlaceCodigoFuente}>
                  Repositorio de código
                </ExternalLink>
                <ExternalLink href={project.enlaceSistemaEnFuncionamiento}>
                  Sistema en producción
                </ExternalLink>
                {canManageProject(project) && editing !== project.id && (
                  <button
                    className="button secondary"
                    onClick={() => {
                      setSavedProjectId(null);
                      setEditing(project.id);
                    }}
                  >
                    Editar proyecto
                  </button>
                )}
              </aside>
            </div>
          </>
        )}
      </Resource>
    </>
  );
}
