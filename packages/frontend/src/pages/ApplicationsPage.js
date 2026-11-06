import React, { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  postulacionesService as postulacionesMock,
  proyectosService as proyectosMock,
} from "../services/api";
import { postulacionesService } from "../services/postulaciones";
import { proyectosService } from "../services/proyectos";
import { useActor } from "../hooks/useActor";
import { useAction, useResource } from "../hooks/useResource";
import {
  ActorRequired,
  Badge,
  Empty,
  Feedback,
  Field,
  Notice,
  PageHeader,
  Resource,
  Skills,
  capitalize,
  dateLabel,
  humanize,
  personName,
} from "../components/UI";

export default function ApplicationsPage() {
  const { actor } = useActor();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const action = useAction();
  const isOrg = actor?.tipo === "colectivo";
  const applications = useResource(
    useCallback(
      (signal) =>
        !actor
          ? []
          : isOrg
            ? postulacionesService.listarPorColectivo(actor.id, signal)
            : postulacionesMock.listar(actor, signal),
      [actor, isOrg],
    ),
  );
  const projects = useResource(
    useCallback(
      (signal) =>
        !actor
          ? []
          : isOrg
            ? proyectosService.listarPorColectivo(actor.id, signal)
            : proyectosMock.listar(signal),
      [actor, isOrg],
    ),
  );
  if (!actor) return <ActorRequired />;
  const projectId = params.get("proyecto") || "";
  const ownProjects = (projects.data || []).filter(
    (project) => project.colectivoId === actor.id,
  );
  const filtered = (applications.data || []).filter(
    (p) =>
      (!status || p.estado === status) &&
      (!projectId || p.proyectoId === projectId),
  );
  function refresh() {
    applications.reload();
    projects.reload();
  }
  async function remoteOperation(operation) {
    try {
      return await operation();
    } catch (error) {
      if (error.status === 409) refresh();
      throw error;
    }
  }
  async function review(application, decision) {
    const result = await action.run(
      () =>
        remoteOperation(() =>
          postulacionesService.revisar(actor.id, application.id, decision),
        ),
      decision === "aceptacion"
        ? "Postulación aceptada."
        : "Postulación rechazada.",
    );
    if (result?.ok) refresh();
  }
  async function leave(application) {
    const profile = projects.data
      ?.find((project) => project.id === application.proyectoId)
      ?.perfiles.find((item) => item.id === application.perfilId);
    if (
      !window.confirm(
        isOrg
          ? `Vas a dar de baja únicamente esta postulación del perfil «${profile?.nombre || application.perfilId}». Sus otras participaciones no cambiarán. Esta baja no se puede deshacer. ¿Continuar?`
          : "Esta baja es permanente y no se puede deshacer. Se darán de baja todos los roles aceptados de esta persona en el proyecto, incluso los anónimos. ¿Continuar?",
      )
    )
      return;
    const result = await action.run(
      () =>
        remoteOperation(() =>
          isOrg
            ? postulacionesService.darDeBaja(actor.id, application.id)
            : postulacionesMock.baja(
                actor,
                application.proyectoId,
                application.personaId,
              ),
        ),
      isOrg ? "Postulación dada de baja." : "Participaciones dadas de baja.",
    );
    if (result?.ok) refresh();
  }
  return (
    <>
      <PageHeader
        title={isOrg ? "Solicitudes recibidas" : "Mis postulaciones"}
        eyebrow={isOrg ? "TU PRÓXIMO EQUIPO" : "TU APORTE EN MARCHA"}
      >
        {isOrg
          ? "Revisá las solicitudes y encontrá a quienes van a impulsar tus proyectos."
          : "Seguí tus solicitudes y los proyectos en los que tu aporte ya está en marcha."}
      </PageHeader>
      {!isOrg && (
        <Notice>
          Este es tu espacio personal: ves tus postulaciones y su estado,
          incluidas las anónimas. Tu identidad sigue oculta en las vistas
          públicas cuando elegís participar de forma anónima.
        </Notice>
      )}
      {actor && (
        <div className="filters">
          <Field
            label="Estado de la postulación"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <select>
              <option value="">Todos los estados</option>
              {["PENDIENTE", "ACEPTADA", "RECHAZADA", "BAJA"].map((s) => (
                <option key={s} value={s}>
                  {capitalize(humanize(s))}
                </option>
              ))}
            </select>
          </Field>
          {isOrg && (
            <Field
              label="Proyecto"
              value={projectId}
              disabled={projects.loading || !!projects.error}
              onChange={(event) => {
                const selected = event.target.value;
                setParams(
                  (current) => {
                    const next = new URLSearchParams(current);
                    if (selected) next.set("proyecto", selected);
                    else next.delete("proyecto");
                    return next;
                  },
                  { replace: true },
                );
              }}
            >
              <select>
                <option value="">Todos los proyectos</option>
                {projectId && !ownProjects.some((p) => p.id === projectId) && (
                  <option value={projectId} disabled>
                    Proyecto {projectId.slice(0, 8)}
                  </option>
                )}
                {ownProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.titulo}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
      )}
      <Feedback action={action} />
      {projects.error && (
        <Notice>
          Los nombres de proyectos no pudieron cargarse; se muestran sus
          identificadores.{" "}
          <button className="text-button" onClick={projects.reload}>
            Reintentar
          </button>
        </Notice>
      )}
      <Resource resource={applications}>
        {filtered.length ? (
          <div className="application-list">
            {filtered.map((application) => {
              const project = projects.data?.find(
                (p) => p.id === application.proyectoId,
              );
              const profile = project?.perfiles.find(
                (p) => p.id === application.perfilId,
              );
              const person =
                application.estado === "ACEPTADA"
                  ? application.personaColaboradora
                  : null;
              const skills = application.resumenEvaluacion?.habilidades;
              const required = profile?.habilidadesRequeridas;
              const skillCodes = skills?.map((skill) => skill.codigo);
              const missing = required?.filter(
                (code) => !skillCodes?.includes(code),
              );
              const occupants = profile?.postulacionesAceptadas.length;
              const reference = application.id
                .replace(/^postulacion-/, "")
                .slice(-8)
                .padStart(3, "0");
              return (
                <article className="panel" key={application.id}>
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">
                        {isOrg ? `Solicitud #${reference} · ` : ""}
                        {profile?.nombre ||
                          `Perfil ${application.perfilId.slice(0, 8)}`}
                      </p>
                      <h2>
                        <Link to={`/proyectos/${application.proyectoId}`}>
                          {project?.titulo ||
                            `Proyecto ${application.proyectoId.slice(0, 8)}`}
                        </Link>
                      </h2>
                    </div>
                    <Badge
                      tone={
                        application.estado === "ACEPTADA"
                          ? "green"
                          : application.estado === "PENDIENTE"
                            ? "amber"
                            : ""
                      }
                    >
                      {capitalize(humanize(application.estado))}
                    </Badge>
                  </div>
                  <p>
                    Enviada el {dateLabel(application.fechaPostulacion)} ·{" "}
                    {application.esAnonima
                      ? "Participación anónima"
                      : "Participación pública"}
                  </p>
                  {application.fechaRevision && (
                    <p className="muted">
                      Revisada el {dateLabel(application.fechaRevision)}
                    </p>
                  )}
                  {application.fechaBaja && (
                    <p className="muted">
                      Baja del {dateLabel(application.fechaBaja)} ·{" "}
                      {humanize(application.origenBaja)}
                    </p>
                  )}
                  {isOrg && (
                    <section aria-label="Evaluación de la postulación">
                      <h3>Habilidades declaradas</h3>
                      {skills ? (
                        skills.length ? (
                          <Skills skills={skills} />
                        ) : (
                          <p>No declaró habilidades.</p>
                        )
                      ) : (
                        <p>Habilidades no disponibles.</p>
                      )}
                      {skills && required && (
                        <>
                          <p>
                            Cumple {required.length - missing.length} de{" "}
                            {required.length} habilidades requeridas.
                          </p>
                          {missing.length > 0 && (
                            <div>
                              <p className="muted">
                                Habilidades requeridas que no declaró:
                              </p>
                              <Skills skills={missing} />
                            </div>
                          )}
                        </>
                      )}
                      {profile && (
                        <p>
                          Cupo del rol: {occupants}{" "}
                          {profile.limiteColaboraciones
                            ? `de ${profile.limiteColaboraciones} ocupado${occupants === 1 ? "" : "s"}`
                            : `ocupado${occupants === 1 ? "" : "s"} · Sin límite`}
                        </p>
                      )}
                    </section>
                  )}
                  {person ? (
                    <details className="contact-details">
                      <summary>
                        Ver datos y contactos de {personName(person)}
                      </summary>
                      <dl>
                        <dt>Nombre y apellido</dt>
                        <dd>
                          {[person.nombre, person.apellido]
                            .filter(Boolean)
                            .join(" ") || "No informado"}
                        </dd>
                        <dt>Nombre de fantasía</dt>
                        <dd>{person.nombreFantasia || "No informado"}</dd>
                        <dt>Pronombres</dt>
                        <dd>
                          {person.pronombres?.join(" / ") || "No informados"}
                        </dd>
                      </dl>
                      <p>{person.presentacion || "Sin presentación."}</p>
                      <h3>Cuentas</h3>
                      {person.cuentas?.length ? (
                        <ul className="record-list">
                          {person.cuentas.map((account) => (
                            <li
                              key={`${account.tipo}-${account.nombreUsuario}`}
                            >
                              <strong>{account.tipo}</strong>
                              <span>{account.nombreUsuario}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>No agregó cuentas.</p>
                      )}
                      <p>
                        {person.aceptaMensajeriaInterna
                          ? "Mensajería interna habilitada."
                          : "Mensajería interna no habilitada."}
                      </p>
                      <h3>Medios de contacto</h3>
                      <ul className="record-list">
                        {person.mediosDeContacto.map((m) => (
                          <li key={m.id}>
                            <strong>{m.tipo}</strong>
                            <span>{m.valor}</span>
                          </li>
                        ))}
                      </ul>
                      {!person.mediosDeContacto.length && (
                        <p>No agregó medios de contacto.</p>
                      )}
                      <Link to={`/comunidad/${application.personaId}`}>
                        Ver perfil
                      </Link>
                    </details>
                  ) : (
                    isOrg && (
                      <p className="muted">
                        {application.estado === "PENDIENTE"
                          ? "La identidad y los contactos se habilitan al aceptar."
                          : "La identidad y los contactos solo están disponibles mientras la postulación está aceptada."}
                      </p>
                    )
                  )}
                  <div className="actions">
                    {isOrg && application.estado === "PENDIENTE" && (
                      <>
                        <button
                          className="button"
                          disabled={action.pending}
                          onClick={() => review(application, "aceptacion")}
                        >
                          Aceptar postulación
                        </button>
                        <button
                          className="button secondary"
                          disabled={action.pending}
                          onClick={() => review(application, "rechazo")}
                        >
                          Rechazar
                        </button>
                      </>
                    )}
                    {application.estado === "ACEPTADA" && (
                      <button
                        className="text-button danger"
                        disabled={action.pending}
                        onClick={() => leave(application)}
                      >
                        {isOrg
                          ? "Dar de baja de este perfil"
                          : "Darme de baja del proyecto"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty
            title={
              isOrg
                ? "Las próximas conexiones están por llegar"
                : "Tu próxima colaboración te espera"
            }
            action={
              <Link className="button secondary" to="/proyectos">
                Explorar proyectos ↗
              </Link>
            }
          >
            {isOrg
              ? "No hay postulaciones para los filtros seleccionados."
              : "Todavía no hay participaciones públicas aceptadas para mostrar."}
          </Empty>
        )}
      </Resource>
    </>
  );
}
