import React, { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { postulacionesService, proyectosService } from "../services/api";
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
  dateLabel,
  humanize,
  personName,
} from "../components/UI";

export default function ApplicationsPage() {
  const { actor } = useActor();
  const [params] = useSearchParams();
  const [status, setStatus] = useState("");
  const action = useAction();
  const applications = useResource(
    useCallback(
      (signal) => (actor ? postulacionesService.listar(actor, signal) : []),
      [actor],
    ),
  );
  const projects = useResource(
    useCallback((signal) => proyectosService.listar(signal), []),
  );
  if (!actor) return <ActorRequired />;
  const isOrg = actor.tipo === "colectivo";
  const filtered = (applications.data || []).filter(
    (p) =>
      (!status || p.estado === status) &&
      (!params.get("proyecto") || p.proyectoId === params.get("proyecto")),
  );
  async function review(application, decision) {
    const result = await action.run(
      () => postulacionesService.revisar(actor.id, application.id, decision),
      decision === "aceptacion"
        ? "Postulación aceptada."
        : "Postulación rechazada.",
    );
    if (result?.ok) applications.reload();
  }
  async function leave(application) {
    if (
      !window.confirm(
        "Esta baja es permanente y no se puede deshacer. Se darán de baja todos los roles aceptados de esta persona en el proyecto, incluso los anónimos. ¿Continuar?",
      )
    )
      return;
    const result = await action.run(
      () =>
        postulacionesService.baja(
          actor,
          application.proyectoId,
          application.personaId,
        ),
      "Participaciones dadas de baja.",
    );
    if (result?.ok) applications.reload();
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
                  {humanize(s)}
                </option>
              ))}
            </select>
          </Field>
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
              return (
                <article className="panel" key={application.id}>
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">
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
                      {humanize(application.estado)}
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
                  {person ? (
                    <details className="contact-details">
                      <summary>
                        Ver datos y contactos de {personName(person)}
                      </summary>
                      <p>{person.presentacion}</p>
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
                        Los datos personales se comparten únicamente después de
                        aceptar la postulación.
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
                          ? "Desanotar del proyecto"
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
