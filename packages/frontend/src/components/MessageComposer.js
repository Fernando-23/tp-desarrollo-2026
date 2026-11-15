import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { proyectosService } from "../services/proyectos";
import { notificacionesService } from "../services/notificaciones";
import { useResource } from "../hooks/useResource";
import { useAction } from "../hooks/useAction";
import {
  Feedback,
  Field,
  Notice,
  Resource,
  isSearchOpen,
  personName,
} from "./UI";

export function InvitationForm({
  colectivoId,
  person,
  people,
  initialProjectId,
  initialProfileId,
  onCancel,
  onPendingChange,
  onResults,
  initialResults = null,
  initialContent = "",
  warning = false,
}) {
  const recipients = people || [person];
  const [projectId, setProjectId] = useState(initialProjectId);
  const [profileId, setProfileId] = useState(initialProfileId);
  const [content, setContent] = useState(initialContent);
  const [results, setResults] = useState(initialResults);
  const [progress, setProgress] = useState(null);
  const [sent, setSent] = useState(false);
  const action = useAction();
  useEffect(() => { onPendingChange?.(action.pending); }, [action.pending, onPendingChange]);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const projects = useResource(
    useCallback(
      (signal) => proyectosService.listarPorColectivo(colectivoId, signal),
      [colectivoId],
    ),
  );
  const ownSkills = recipients.map(p => new Set(p.habilidades.map(skill => skill.codigo)));
  const compatible = (profile) =>
    Array.isArray(profile.habilidadesRequeridas) &&
    profile.busquedaAbierta !== false &&
    ownSkills.every(codes => profile.habilidadesRequeridas.some(code => codes.has(code)));
  const available = (projects.data || []).filter(
    (project) => isSearchOpen(project) && project.perfiles.some(compatible),
  );
  const project = available.find((item) => item.id === projectId);
  const profiles = project?.perfiles.filter(compatible) || [];
  const profile = profiles.find((item) => item.id === profileId);
  async function submit(event) {
    event.preventDefault();
    const result = await action.run(async () => {
      if (!project || !profile || !isSearchOpen(project))
        throw new Error(
          "Elegí un proyecto con búsqueda abierta y un perfil compatible.",
        );
      if (!content.trim())
        throw new Error("Escribí el mensaje de la invitación.");
      if (!recipients.length || recipients.some(p => !p.aceptaMensajeriaInterna))
        throw new Error("Todas las destinatarias deben aceptar mensajería interna.");
      if (people) {
        return notificacionesService.enviarAVarias(colectivoId, {
          personaIds: recipients.map(p => p.id), proyectoId: project.id, perfilId: profile.id, contenido: content.trim(),
        }, {
          isActive: () => mounted.current,
          onProgress: next => { if (mounted.current) setProgress(next); },
        });
      }
      try {
        return await notificacionesService.enviar(colectivoId, {
          personaId: person.id,
          proyectoId: project.id,
          perfilId: profile.id,
          contenido: content.trim(),
        });
      } catch (error) {
        if (error.status === 409 && mounted.current) projects.reload();
        throw error;
      }
    }, people ? "" : "Invitación enviada en la mensajería interna.");
    if (result?.ok && mounted.current) {
      if (people) {
        setResults(result.data);
        onResults?.({ people: recipients, results: result.data, content: content.trim() });
      } else {
        setSent(true);
        onResults?.({ people: recipients, results: [{ personaId: person.id, estado: "ENVIADA", notificacion: result.data }], content: content.trim() });
      }
    }
  }
  if (results) {
    const confirmed = results.filter(r => r.estado === "ENVIADA").length;
    const allSent = confirmed === results.length;
    const labels = { ENVIADA: "Enviada", RECHAZADA: "Rechazada", SIN_CONFIRMAR: "Sin confirmar", NO_ENVIADA: "No enviada" };
    return <section className="panel" aria-label="Resultado del envío">
      <h2>Resultado del envío</h2>
      <Notice kind={allSent ? "success" : "info"}>
        {allSent ? `El mensaje fue enviado a ${confirmed} ${confirmed === 1 ? "colaboradora" : "colaboradoras"}.` : `Se confirmaron ${confirmed} de ${results.length} invitaciones.`}
      </Notice>
      <ul className="invitation-results">
        {results.map(result => <li key={result.personaId}>
          <strong>{personName(recipients.find(p => p.id === result.personaId))}</strong>: {labels[result.estado]}
          {result.detalle && <p>{result.detalle}</p>}
        </li>)}
      </ul>
      {results.some(r => r.estado === "SIN_CONFIRMAR") && <Notice>Hay envíos sin confirmar. Revisá Mensajes enviados antes de repetirlos: podrían haberse creado.</Notice>}
      {!allSent && <><h3>Mensaje conservado</h3><p className="message-content">{content}</p></>}
      <div className="actions">
        <Link className="button" to="/mensajes">Ver mensajes enviados</Link>
        <button className="button secondary" type="button" onClick={onCancel}>Cerrar</button>
      </div>
    </section>;
  }
  if (sent)
    return (
      <section className="panel" aria-label="Invitación enviada">
        <Notice kind="success">
          Invitación enviada en la mensajería interna.
        </Notice>
        <Link className="button" to="/mensajes">
          Ver mensajes enviados
        </Link>{" "}
        <button className="button secondary" onClick={onCancel}>
          Cerrar
        </button>
      </section>
    );
  return (
    <section className="panel" aria-labelledby="invitation-title">
      <h2 id="invitation-title">Invitar a colaborar</h2>
      {people ? <><p>Para {recipients.length} {recipients.length === 1 ? "colaboradora" : "colaboradoras"}:</p>
        <ul>{recipients.map(p => <li key={p.id}>{personName(p)}</li>)}</ul></> : <p>Para {personName(person)}</p>}
      {warning && <Notice>Ya hubo un envío sin confirmar para alguna destinataria. Revisá Mensajes enviados antes de volver a enviarle.</Notice>}
      <form onSubmit={submit}>
        <Feedback action={action} />
        {action.pending && progress && <p role="status">Procesando {progress.actual} de {progress.total}…</p>}
        <fieldset disabled={action.pending}>
          <Resource resource={projects}>
            {!available.length && (
              <Notice>
                No tenés proyectos con búsqueda abierta y perfiles compatibles
                con {people ? "todas las destinatarias" : "esta persona"}.
              </Notice>
            )}
            {((projectId && !project) || (profileId && !profile)) && (
              <Notice>
                La selección anterior ya no está disponible para invitar. Elegí
                un proyecto y perfil.
              </Notice>
            )}
            <div className="form-grid">
              <Field
                label="Proyecto"
                value={project?.id || ""}
                onChange={(event) => {
                  setProjectId(event.target.value);
                  setProfileId("");
                }}
              >
                <select required>
                  <option value="">Elegir proyecto</option>
                  {available.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.titulo}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Perfil"
                value={profile?.id || ""}
                disabled={!project}
                onChange={(event) => setProfileId(event.target.value)}
              >
                <select required>
                  <option value="">Elegir perfil</option>
                  {profiles.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nombre}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Resource>
          <Field
            label="Mensaje de la invitación"
            value={content}
            onChange={(event) => setContent(event.target.value)}
          >
            <textarea required rows={5} />
          </Field>
          <div className="actions">
            <button
              className="button"
              type="submit"
              disabled={
                projects.loading ||
                !!projects.error ||
                !profile ||
                !content.trim()
              }
            >
              {action.pending ? "Enviando…" : people ? `Enviar a ${recipients.length} ${recipients.length === 1 ? "colaboradora" : "colaboradoras"}` : "Enviar invitación"}
            </button>
            <button
              className="button secondary"
              type="button"
              onClick={onCancel}
            >
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

const composerProps = {
  colectivoId: PropTypes.string.isRequired,
  person: PropTypes.object.isRequired,
  initialProjectId: PropTypes.string,
  initialProfileId: PropTypes.string,
};
InvitationForm.propTypes = {
  ...composerProps,
  person: PropTypes.object,
  people: PropTypes.arrayOf(PropTypes.object),
  onCancel: PropTypes.func.isRequired,
  onPendingChange: PropTypes.func,
  onResults: PropTypes.func,
  initialResults: PropTypes.array,
  initialContent: PropTypes.string,
  warning: PropTypes.bool,
};

export default function MessageComposer({
  colectivoId,
  person,
  initialProjectId = "",
  initialProfileId = "",
}) {
  const [open, setOpen] = useState(false);
  return open ? (
    <InvitationForm
      colectivoId={colectivoId}
      person={person}
      initialProjectId={initialProjectId}
      initialProfileId={initialProfileId}
      onCancel={() => setOpen(false)}
    />
  ) : (
    <button className="button" onClick={() => setOpen(true)}>
      Enviar mensaje
    </button>
  );
}
MessageComposer.propTypes = composerProps;
