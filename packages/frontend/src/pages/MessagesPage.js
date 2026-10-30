import React, { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  colaboradoresService,
  mensajesService,
  proyectosService,
} from "../services/api";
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
  const messages = useResource(
    useCallback(
      (signal) => (actor ? mensajesService.listar(actor, signal) : []),
      [actor],
    ),
  );
  const projects = useResource(
    useCallback((signal) => proyectosService.listar(signal), []),
  );
  const people = useResource(
    useCallback(
      (signal) =>
        actor?.tipo === "colectivo" ? colaboradoresService.listar(signal) : [],
      [actor],
    ),
  );
  if (!actor) return <ActorRequired />;
  const sent = actor.tipo === "colectivo";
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
              Invitar a colaborar ↗
            </Link>
          ) : undefined
        }
      >
        {sent
          ? "Las invitaciones que enviaste desde tu organización."
          : "Las organizaciones que quieren construir con vos."}
      </PageHeader>
      <div className="section-heading">
        <h2>{sent ? "Enviados" : "Recibidos"}</h2>
        <button className="button secondary" onClick={messages.reload}>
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
                        ? `Para ${personName(people.data?.find((p) => p.id === message.personaId) || {})}`
                        : `De ${project?.colectivo || `organización ${message.colectivoId.slice(0, 8)}`}`}{" "}
                      · {role?.nombre || "Perfil del proyecto"}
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
                : "Acá vas a encontrar las invitaciones que recibas de las organizaciones."}
          </Empty>
        )}
      </Resource>
    </>
  );
}
