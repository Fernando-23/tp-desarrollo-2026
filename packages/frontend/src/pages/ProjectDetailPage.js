import React, { useCallback, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { proyectosService } from "../services/proyectos";
import { useResource } from "../hooks/useResource";
import { useActor } from "../hooks/useActor";
import ProjectEditForm from "../components/ProjectEditForm";
import ShareProject from "../components/ShareProject";
import SocialProfiles from "../components/SocialProfiles";
import ProjectProfiles from "../components/ProjectProfiles";
import ProjectMilestones from "../components/ProjectMilestones";
import {
  Badge,
  Notice,
  ExternalLink,
  PageHeader,
  Resource,
  dateLabel,
  humanize,
  isSearchOpen,
} from "../components/UI";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { actor, canManageProject } = useActor();
  const [editing, setEditing] = useState(null);
  const [savedProjectId, setSavedProjectId] = useState(null);
  const [profileNotice, setProfileNotice] = useState(null);
  const [savedMilestonesId, setSavedMilestonesId] = useState(null);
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
      {profileNotice?.id === id && <Notice kind="success">{profileNotice.message}</Notice>}
      {savedMilestonesId === id && <Notice kind="success">Hitos actualizados.</Notice>}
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
                    <ProjectMilestones key={`${project.id}:${actor?.id || "publico"}`} project={project} canManage={canManageProject(project)} scope={actor?.id || "publico"} onSaved={() => { setSavedMilestonesId(project.id); resource.reload(); }} onReload={resource.reload} />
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
                  <ProjectProfiles key={`${project.id}:${actor?.id || "publico"}:${project.estado}`} project={project} actor={actor} canManage={canManageProject(project)} onSaved={message => { setProfileNotice({ id: project.id, message }); resource.reload(); }} />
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
                <ShareProject project={project} />
              </aside>
            </div>
          </>
        )}
      </Resource>
    </>
  );
}
