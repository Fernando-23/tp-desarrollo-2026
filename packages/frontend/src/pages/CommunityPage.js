import React, { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  colaboradoresService,
  mensajesService,
  postulacionesService,
  proyectosService,
} from "../services/api";
import { useActor } from "../hooks/useActor";
import { useAction, useResource } from "../hooks/useResource";
import {
  Badge,
  Empty,
  Feedback,
  Field,
  Notice,
  PageHeader,
  Resource,
  Skills,
  personName,
  isSearchOpen,
} from "../components/UI";

function MessageComposer({ person, projectId, profileId }) {
  const { actor } = useActor();
  const [content, setContent] = useState("");
  const action = useAction();
  async function send(e) {
    e.preventDefault();
    const result = await action.run(
      () =>
        mensajesService.enviar(actor.id, {
          personaId: person.id,
          proyectoId: projectId,
          perfilId: profileId,
          contenido: content.trim(),
        }),
      "Mensaje interno enviado. Podés consultarlo en tu bandeja.",
    );
    if (result?.ok) setContent("");
  }
  return (
    <details className="composer">
      <summary>Invitar a colaborar ↗</summary>
      <form className="form-stack" onSubmit={send}>
        <Field
          label={`Mensaje para ${personName(person)}`}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
        >
          <textarea
            rows={4}
            placeholder="Presentá tu proyecto y contale por qué te gustaría que se sume."
          />
        </Field>
        <p className="muted">
          Se enviará desde {actor.nombre}. Podés consultarlo en tus mensajes
          enviados.
        </p>
        <Feedback action={action} />
        <button className="button" disabled={action.pending || !content.trim()}>
          {action.pending ? "Enviando…" : "Enviar mensaje"}
        </button>
      </form>
    </details>
  );
}
MessageComposer.propTypes = {
  person: PropTypes.object.isRequired,
  projectId: PropTypes.string.isRequired,
  profileId: PropTypes.string.isRequired,
};

export default function CommunityPage() {
  const { isOrganization, canManageProject } = useActor();
  const [params, setParams] = useSearchParams();
  const projectId = isOrganization ? params.get("proyecto") || "" : "";
  const profileId = isOrganization ? params.get("perfil") || "" : "";
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState("");
  const projects = useResource(
    useCallback(
      (signal) => (isOrganization ? proyectosService.listar(signal) : []),
      [isOrganization],
    ),
  );
  const people = useResource(
    useCallback(
      (signal) =>
        projectId && profileId
          ? proyectosService.personasCompatibles(projectId, profileId, signal)
          : colaboradoresService.listar(signal),
      [projectId, profileId],
    ),
  );
  const project = projects.data?.find((p) => p.id === projectId);
  const skills = [
    ...new Map(
      (people.data || [])
        .flatMap((p) => p.habilidades)
        .map((h) => [h.codigo, h]),
    ).values(),
  ];
  const filtered = (people.data || []).filter(
    (p) =>
      `${personName(p)} ${p.presentacion || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!skill || p.habilidades.some((h) => h.codigo === skill)),
  );
  return (
    <>
      <PageHeader title="Personas que hacen la diferencia.">
        Encontrá habilidades, compartí ideas y construí nuevas conexiones.
      </PageHeader>
      <div className="panel filters">
        <Field
          label="Buscar en la comunidad"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nombre o presentación…"
        />
        <Field
          label="Habilidad"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
        >
          <select>
            <option value="">Todas las habilidades</option>
            {skills.map((h) => (
              <option key={h.codigo} value={h.codigo}>
                {h.titulo}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {isOrganization && (
        <details className="panel" open={!!projectId}>
          <summary>Buscar personas compatibles con un perfil</summary>
          <Resource resource={projects}>
            <div className="form-grid">
              <Field
                label="Proyecto"
                value={projectId}
                onChange={(e) => {
                  setParams(e.target.value ? { proyecto: e.target.value } : {});
                  setSkill("");
                }}
              >
                <select>
                  <option value="">Elegir proyecto</option>
                  {projects.data?.filter(canManageProject).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titulo}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Perfil necesario"
                value={profileId}
                disabled={!project}
                onChange={(e) => {
                  setParams({
                    proyecto: projectId,
                    ...(e.target.value ? { perfil: e.target.value } : {}),
                  });
                  setSkill("");
                }}
              >
                <select>
                  <option value="">Elegir perfil</option>
                  {project?.perfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Resource>
        </details>
      )}
      <Resource resource={people}>
        <p className="result-count" aria-live="polite">
          {filtered.length} personas{" "}
          {projectId && profileId
            ? "compatibles con el perfil"
            : "en la comunidad"}
        </p>
        {filtered.length ? (
          <div className="people-grid">
            {filtered.map((person) => (
              <article className="panel person-card" key={person.id}>
                <span className="avatar large">
                  {personName(person).slice(0, 2).toUpperCase()}
                </span>
                <h2>
                  <Link to={`/comunidad/${person.id}`}>
                    {personName(person)}
                  </Link>
                </h2>
                <p className="muted">{person.pronombres?.join(" / ")}</p>
                <p>{person.presentacion || "Sin presentación."}</p>
                <Skills skills={person.habilidades} />
                <Badge tone={person.aceptaMensajeriaInterna ? "green" : ""}>
                  {person.aceptaMensajeriaInterna
                    ? "Acepta mensajes internos"
                    : "Mensajería no habilitada"}
                </Badge>
                {canManageProject(project) &&
                  isSearchOpen(project) &&
                  projectId &&
                  profileId &&
                  person.aceptaMensajeriaInterna && (
                    <MessageComposer
                      person={person}
                      projectId={projectId}
                      profileId={profileId}
                    />
                  )}
              </article>
            ))}
          </div>
        ) : (
          <Empty title="No encontramos coincidencias">
            Probá con otra búsqueda o con un perfil diferente.
          </Empty>
        )}
      </Resource>
    </>
  );
}

export function PersonDetailPage() {
  const { id } = useParams();
  const { actor } = useActor();
  const person = useResource(
    useCallback((signal) => colaboradoresService.obtener(id, signal), [id]),
  );
  // Other people's contacts are only consumed from the acceptance-scoped DTO.
  const permission = useResource(
    useCallback(
      (signal) =>
        actor?.tipo === "colectivo"
          ? postulacionesService.listar(actor, signal)
          : [],
      [actor],
    ),
  );
  const accepted = permission.data?.find(
    (p) =>
      p.estado === "ACEPTADA" && p.personaId === id && p.personaColaboradora,
  );
  return (
    <>
      <Link className="back-link" to="/comunidad">
        ← Volver a la comunidad
      </Link>
      <Resource resource={person}>
        {person.data && (
          <>
            <PageHeader title={personName(person.data)}>
              {person.data.presentacion}
            </PageHeader>
            <section className="panel">
              <h2>Habilidades para compartir</h2>
              <Skills skills={person.data.habilidades} />
              <p>{person.data.pronombres?.join(" / ")}</p>
              <p>
                {person.data.aceptaMensajeriaInterna
                  ? "Acepta mensajes de colectivos con perfiles compatibles."
                  : "No tiene habilitada la mensajería interna."}
              </p>
            </section>
            <section className="panel">
              <h2>Datos de contacto</h2>
              {actor?.tipo === "colaboradora" && actor.id === id ? (
                <Link className="button secondary" to="/mi-perfil">
                  Administrar mis contactos
                </Link>
              ) : (
                <Resource resource={permission}>
                  {accepted ? (
                    <>
                      <Notice kind="success">
                        Acceso habilitado por una postulación aceptada en tu
                        colectivo.
                      </Notice>
                      <ul className="record-list">
                        {accepted.personaColaboradora.mediosDeContacto.map(
                          (m) => (
                            <li key={m.id}>
                              <strong>{m.tipo}</strong>
                              <span>{m.valor}</span>
                            </li>
                          ),
                        )}
                      </ul>
                      {!accepted.personaColaboradora.mediosDeContacto
                        .length && (
                        <p>Esta persona no agregó medios de contacto.</p>
                      )}
                    </>
                  ) : (
                    <Notice>
                      No tenés acceso a los contactos de este perfil. Solo se
                      comparten con un colectivo que tenga una postulación
                      aceptada vigente.
                    </Notice>
                  )}
                </Resource>
              )}
            </section>
          </>
        )}
      </Resource>
    </>
  );
}
