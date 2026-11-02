import React, { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation, useParams } from "react-router-dom";
import { postulacionesService, proyectosService } from "../services/api";
import { useActor } from "../hooks/useActor";
import { useAction, useResource } from "../hooks/useResource";
import ProfileForm, {
  emptyProfile,
  profilePayload,
} from "../components/ProfileForm";
import {
  Badge,
  Check,
  Empty,
  ExternalLink,
  Feedback,
  Notice,
  PageHeader,
  Resource,
  Skills,
  dateLabel,
  humanize,
  isSearchOpen,
} from "../components/UI";

function RoleCard({
  profile,
  project,
  reload,
  application,
  reloadApplications,
  applicationsReady,
}) {
  const { actor, canManageProject } = useActor();
  const action = useAction();
  const [anonymous, setAnonymous] = useState(false);
  const [sent, setSent] = useState(false);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState(profile);
  const [validation, setValidation] = useState("");
  async function apply() {
    const result = await action.run(
      () =>
        postulacionesService.crear(actor.id, {
          proyectoId: project.id,
          perfilId: profile.id,
          esAnonima: anonymous,
        }),
      "Postulación enviada. La organización revisará tu solicitud.",
    );
    if (result?.ok) {
      setSent(true);
      reloadApplications();
    }
  }
  async function save(e) {
    e.preventDefault();
    if (
      !form.habilidadesRequeridas.length ||
      !form.modalidadesColaboracion.length
    ) {
      setValidation("Elegí al menos una habilidad requerida y una modalidad.");
      return;
    }
    setValidation("");
    const result = await action.run(() =>
      proyectosService.guardarPerfil(
        project.id,
        profilePayload(form),
        profile.id,
        actor.id,
      ),
    );
    if (result?.ok) {
      setEdit(false);
      reload();
    }
  }
  async function remove() {
    if (
      !window.confirm(
        "¿Eliminar este perfil? La acción no se puede deshacer y puede afectar las consultas de postulaciones asociadas.",
      )
    )
      return;
    const result = await action.run(() =>
      proyectosService.eliminarPerfil(project.id, profile.id, actor.id),
    );
    if (result?.ok) reload();
  }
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
          {profile.limiteColaboraciones
            ? ` / ${profile.limiteColaboraciones}`
            : ""}{" "}
          ocupantes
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
                {p.personaId ? (
                  <Link to={`/comunidad/${p.personaId}`}>
                    Ver perfil de participante · {p.personaId.slice(0, 8)}
                  </Link>
                ) : (
                  "Participación anónima"
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>El equipo todavía está por formarse.</p>
        )}
      </div>
      <Feedback action={action} />
      {actor?.tipo === "colaboradora" &&
        (sent || ["ACEPTADA", "PENDIENTE"].includes(application?.estado)) && (
          <Notice
            kind={application?.estado === "ACEPTADA" ? "success" : "info"}
          >
            {application?.estado === "ACEPTADA"
              ? "Ya formás parte de este rol."
              : "Tu postulación está pendiente de revisión."}{" "}
            <Link to="/postulaciones">Ver mis postulaciones</Link>
          </Notice>
        )}
      {actor?.tipo === "colaboradora" &&
        applicationsReady &&
        isSearchOpen(project) &&
        !sent &&
        !["ACEPTADA", "PENDIENTE"].includes(application?.estado) && (
          <div className="apply-box">
            <Check
              label="Participar de forma anónima en las vistas públicas"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
            />
            <small>
              Si te aceptan, la organización podrá ver tu identidad y tus
              contactos, incluso en una participación anónima.
            </small>
            <button
              className="button"
              disabled={action.pending}
              onClick={apply}
            >
              {action.pending ? "Enviando…" : "Postularme a este perfil"} ↗
            </button>
          </div>
        )}
      {!isSearchOpen(project) && (
        <p className="muted">Este proyecto no recibe nuevas postulaciones.</p>
      )}
      {!actor && isSearchOpen(project) && (
        <Link
          className="button secondary"
          to="/espacio"
          state={{ returnTo: `/proyectos/${project.id}` }}
        >
          Elegir mi perfil para postularme
        </Link>
      )}
      {canManageProject(project) && (
        <>
          <div className="actions">
            <Link
              className="button secondary"
              to={`/comunidad?proyecto=${project.id}&perfil=${profile.id}`}
            >
              Buscar personas compatibles ↗
            </Link>
            <button className="text-button" onClick={() => setEdit(!edit)}>
              {edit ? "Cancelar edición" : "Editar rol"}
            </button>
            <button
              className="text-button danger"
              disabled={action.pending}
              onClick={remove}
            >
              Eliminar rol
            </button>
          </div>
          {edit && (
            <form className="subpanel form-stack" onSubmit={save}>
              <ProfileForm value={form} onChange={setForm} />
              {validation && <Notice kind="error">{validation}</Notice>}
              <button className="button" disabled={action.pending}>
                Guardar rol
              </button>
            </form>
          )}
        </>
      )}
    </article>
  );
}
RoleCard.propTypes = {
  profile: PropTypes.object.isRequired,
  project: PropTypes.object.isRequired,
  reload: PropTypes.func.isRequired,
  application: PropTypes.object,
  reloadApplications: PropTypes.func.isRequired,
  applicationsReady: PropTypes.bool.isRequired,
};

function AddRole({ projectId, reload }) {
  const { actor } = useActor();
  const [form, setForm] = useState({ ...emptyProfile });
  const [validation, setValidation] = useState("");
  const action = useAction();
  async function submit(e) {
    e.preventDefault();
    if (
      !form.habilidadesRequeridas.length ||
      !form.modalidadesColaboracion.length
    ) {
      setValidation("Elegí al menos una habilidad requerida y una modalidad.");
      return;
    }
    setValidation("");
    const result = await action.run(() =>
      proyectosService.guardarPerfil(
        projectId,
        profilePayload(form),
        undefined,
        actor.id,
      ),
    );
    if (result?.ok) reload();
  }
  return (
    <details className="panel">
      <summary>+ Agregar un perfil al equipo</summary>
      <form className="form-stack" onSubmit={submit}>
        <ProfileForm value={form} onChange={setForm} />
        {validation && <Notice kind="error">{validation}</Notice>}
        <Feedback action={action} />
        <button className="button" disabled={action.pending}>
          Agregar perfil
        </button>
      </form>
    </details>
  );
}
AddRole.propTypes = {
  projectId: PropTypes.string.isRequired,
  reload: PropTypes.func.isRequired,
};

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { actor, canManageProject } = useActor();
  const location = useLocation();
  const advance = location.pathname.endsWith("/avance");
  const resource = useResource(
    useCallback((signal) => proyectosService.obtener(id, signal), [id]),
  );
  const applications = useResource(
    useCallback(
      (signal) =>
        actor?.tipo === "colaboradora"
          ? postulacionesService.listar(actor, signal)
          : [],
      [actor],
    ),
  );
  const action = useAction();
  const project = resource.data;
  async function close() {
    if (
      !window.confirm(
        "¿Cerrar el proyecto? Dejará de recibir nuevas postulaciones y no hay una opción para reabrirlo.",
      )
    )
      return;
    const result = await action.run(
      () => proyectosService.cerrar(id, actor.id),
      "Proyecto cerrado.",
    );
    if (result?.ok) resource.reload();
  }
  async function leave() {
    if (
      !window.confirm(
        "La baja es permanente: se darán de baja todas tus participaciones aceptadas en este proyecto, incluso las anónimas. Esta acción no se puede deshacer. ¿Querés continuar?",
      )
    )
      return;
    const result = await action.run(
      () => postulacionesService.baja(actor, id),
      "Te diste de baja del proyecto.",
    );
    if (result?.ok) {
      resource.reload();
      applications.reload();
    }
  }
  return (
    <>
      <Link to="/proyectos" className="back-link">
        ← Explorar proyectos
      </Link>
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
                    : humanize(project.estado)}
                </Badge>
              }
            >
              {project.descripcion}
            </PageHeader>
            <nav className="tabs" aria-label="Secciones del proyecto">
              <Link
                aria-current={!advance ? "page" : undefined}
                to={`/proyectos/${id}`}
              >
                Sobre el proyecto
              </Link>
              <Link
                aria-current={advance ? "page" : undefined}
                to={`/proyectos/${id}/avance`}
              >
                Avance y resultados
              </Link>
            </nav>
            <Feedback action={action} />
            {applications.error && (
              <Notice kind="error">{applications.error}</Notice>
            )}
            <div className="detail-grid">
              <div>
                {advance ? (
                  <section className="panel">
                    <h2>Los pasos que nos acercan al cambio</h2>
                    <div className="progress-placeholder">
                      <strong>{project.porcentajeAvance}% completado</strong>
                      <p>Avance de ejemplo del equipo.</p>
                      <progress
                        aria-label="Avance del proyecto"
                        value={project.porcentajeAvance}
                        max="100"
                      />
                    </div>
                    <h3>Logros del proyecto</h3>
                    {project.logros.length ? (
                      <ul className="record-list">
                        {project.logros.map((logro) => (
                          <li key={logro}>{logro}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>El proyecto está dando sus primeros pasos.</p>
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
                        <RoleCard
                          key={profile.id}
                          profile={profile}
                          project={project}
                          reload={resource.reload}
                          application={applications.data?.find(
                            (p) =>
                              p.proyectoId === project.id &&
                              p.perfilId === profile.id &&
                              ["PENDIENTE", "ACEPTADA"].includes(p.estado),
                          )}
                          reloadApplications={applications.reload}
                          applicationsReady={
                            !applications.loading && !applications.error
                          }
                        />
                      ))
                    ) : (
                      <Empty title="El equipo se está definiendo">
                        Todavía no hay perfiles publicados para postularte.
                      </Empty>
                    )}
                    {canManageProject(project) && (
                      <AddRole projectId={id} reload={resource.reload} />
                    )}
                  </>
                )}
              </div>
              <aside className="panel project-summary">
                <h2>El proyecto, de un vistazo</h2>
                <dl>
                  <dt>Organización</dt>
                  <dd>{project.colectivo}</dd>
                  <dt>Estado</dt>
                  <dd>{humanize(project.estado)}</dd>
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
                {canManageProject(project) && (
                  <>
                    <hr />
                    <h3>Gestión del proyecto</h3>
                    <p>
                      La edición de datos generales y la eliminación del
                      proyecto todavía no están disponibles.
                    </p>
                    <Link
                      className="button secondary"
                      to={`/postulaciones?proyecto=${id}`}
                    >
                      Revisar postulaciones
                    </Link>
                    {project.estado !== "CERRADO" && (
                      <button
                        className="text-button danger"
                        disabled={action.pending}
                        onClick={close}
                      >
                        Cerrar proyecto
                      </button>
                    )}
                  </>
                )}
                {actor?.tipo === "colaboradora" &&
                  applications.data?.some(
                    (p) => p.proyectoId === id && p.estado === "ACEPTADA",
                  ) && (
                    <>
                      <hr />
                      <h3>Mi participación</h3>
                      <p>
                        Podés darte de baja de todos tus roles de este proyecto.
                        También incluye participaciones anónimas.
                      </p>
                      <button
                        className="text-button danger"
                        disabled={action.pending}
                        onClick={leave}
                      >
                        Darme de baja del proyecto
                      </button>
                    </>
                  )}
              </aside>
            </div>
          </>
        )}
      </Resource>
    </>
  );
}
