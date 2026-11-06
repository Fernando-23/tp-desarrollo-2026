import React, { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  mensajesService as mensajesMock,
  proyectosService as proyectosMock,
} from "../services/api";
import { colaboradoresService } from "../services/colaboradores";
import { proyectosService } from "../services/proyectos";
import { notificacionesService } from "../services/notificaciones";
import { useActor } from "../hooks/useActor";
import { useResource } from "../hooks/useResource";
import {
  ActorRequired,
  Empty,
  Field,
  Notice,
  PageHeader,
  Resource,
  dateLabel,
  personName,
} from "../components/UI";

export default function MessagesPage() {
  const { actor } = useActor();
  const [query, setQuery] = useState("");
  const sent = actor?.tipo === "colectivo";
  const messages = useResource(
    useCallback(
      (signal) =>
        !actor
          ? []
          : sent
            ? notificacionesService.listarEnviadas(actor.id, signal)
            : mensajesMock.listar(actor, signal),
      [actor, sent],
    ),
  );
  const projects = useResource(
    useCallback(
      (signal) =>
        !actor
          ? []
          : sent
            ? proyectosService.listarPorColectivo(actor.id, signal)
            : proyectosMock.listar(signal),
      [actor, sent],
    ),
  );
  const people = useResource(
    useCallback(
      (signal) => (sent ? colaboradoresService.listar(signal) : []),
      [sent],
    ),
  );
  if (!actor) return <ActorRequired />;
  const filtered = (messages.data || []).filter((m) =>
    m.contenido.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeader
        title={sent ? "Mensajes enviados" : "Mensajes recibidos"}
        eyebrow="MENSAJES INTERNOS"
        action={
          sent ? (
            <Link className="button" to="/comunidad">
              Buscar personas ↗
            </Link>
          ) : undefined
        }
      >
        {sent
          ? "Las invitaciones que enviaste desde tu colectivo."
          : "Los colectivos que quieren construir con vos."}
      </PageHeader>
      <div className="section-heading">
        <h2>{sent ? "Enviados" : "Recibidos"}</h2>
        <button
          className="button secondary"
          onClick={() => {
            messages.reload();
            projects.reload();
            people.reload();
          }}
        >
          Actualizar bandeja
        </button>
      </div>
      <div className="filters">
        <Field
          label="Buscar en los mensajes"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscá por contenido…"
        />
      </div>
      {projects.error && (
        <Notice>
          Los mensajes están disponibles aunque no se puedan cargar los nombres
          de sus proyectos.
        </Notice>
      )}
      {people.error && (
        <Notice>
          No se pudieron cargar los nombres de las personas; se muestran sus
          referencias.
        </Notice>
      )}
      <Resource resource={messages}>
        {filtered.length ? (
          <div className="message-list">
            {filtered.map((message) => {
              const project = projects.data?.find(
                (p) => p.id === message.proyectoId,
              );
              const role = project?.perfiles.find(
                (p) => p.id === message.perfilId,
              );
              const person = people.data?.find(
                (p) => p.id === message.personaId,
              );
              return (
                <article className="panel message" key={message.id}>
                  <span className="avatar" aria-hidden="true">
                    ✉
                  </span>
                  <div>
                    <div className="section-heading">
                      <h2>
                        {project?.titulo ||
                          `Proyecto ${message.proyectoId.slice(0, 8)}`}
                      </h2>
                      <time dateTime={message.fecha}>
                        {dateLabel(message.fecha)}
                      </time>
                    </div>
                    <p className="muted">
                      {sent
                        ? `Para ${person ? personName(person) : `persona ${message.personaId.slice(0, 8)}`}`
                        : `De ${project?.colectivo || `colectivo ${message.colectivoId.slice(0, 8)}`}`}{" "}
                      ·{" "}
                      {role?.nombre || `Perfil ${message.perfilId.slice(0, 8)}`}
                    </p>
                    <p className="message-content">{message.contenido}</p>
                    <Link to={`/proyectos/${message.proyectoId}`}>
                      Ver proyecto ↗
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty title="Tu bandeja está tranquila">
            {query
              ? "No hay mensajes con ese contenido."
              : sent
                ? "Buscá personas compatibles con un perfil de tu proyecto para enviar una invitación."
                : "Acá vas a encontrar las invitaciones que recibas de los colectivos."}
          </Empty>
        )}
      </Resource>
    </>
  );
}
