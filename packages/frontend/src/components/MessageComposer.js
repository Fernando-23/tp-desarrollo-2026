import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { proyectosService } from "../services/proyectos";
import { notificacionesService } from "../services/notificaciones";
import { useAction, useResource } from "../hooks/useResource";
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
  initialProjectId,
  initialProfileId,
  onCancel,
  onPendingChange,
}) {
  const [projectId, setProjectId] = useState(initialProjectId);
  const [profileId, setProfileId] = useState(initialProfileId);
  const [content, setContent] = useState("");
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
  const codes = new Set(person.habilidades.map((skill) => skill.codigo));
  const compatible = (profile) =>
    Array.isArray(profile.habilidadesRequeridas) &&
    profile.busquedaAbierta !== false &&
    profile.habilidadesRequeridas.some((code) => codes.has(code));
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
    }, "Invitación enviada en la mensajería interna.");
    if (result?.ok && mounted.current) setSent(true);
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
      <p>Para {personName(person)}</p>
      <form onSubmit={submit}>
        <Feedback action={action} />
        <fieldset disabled={action.pending}>
          <Resource resource={projects}>
            {!available.length && (
              <Notice>
                No tenés proyectos con búsqueda abierta y perfiles compatibles
                con esta persona.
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
              {action.pending ? "Enviando…" : "Enviar invitación"}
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
  onCancel: PropTypes.func.isRequired,
  onPendingChange: PropTypes.func,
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
