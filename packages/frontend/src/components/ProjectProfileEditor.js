import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import ProfileForm, { emptyProfile, profilePayload } from "./ProfileForm";
import { habilidadesService } from "../services/habilidades";
import { proyectosService } from "../services/proyectos";
import { useResource } from "../hooks/useResource";
import { useAction } from "../hooks/useAction";
import { Feedback, Notice, Resource } from "./UI";

export default function ProjectProfileEditor({
  projectId,
  profile,
  onSaved,
  onCancel,
}) {
  const [form, setForm] = useState(() => ({
    ...emptyProfile,
    ...profile,
    busquedaAbierta: profile?.busquedaAbierta ?? true,
  }));
  const [validation, setValidation] = useState("");
  const skills = useResource(
    useCallback((signal) => habilidadesService.listar(signal), []),
  );
  const action = useAction();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function save(event) {
    event.preventDefault();
    setValidation("");
    if (
      !form.habilidadesRequeridas.length ||
      !form.modalidadesColaboracion.length
    ) {
      setValidation(
        "El perfil necesita al menos una habilidad requerida y una modalidad.",
      );
      return;
    }
    const body = profilePayload(form);
    if (
      profile &&
      body.limiteColaboraciones !== null &&
      body.limiteColaboraciones < profile.postulacionesAceptadas.length
    ) {
      setValidation(
        `El límite no puede ser menor que las ${profile.postulacionesAceptadas.length} colaboraciones aceptadas.`,
      );
      return;
    }
    const result = await action.run(
      () =>
        profile
          ? proyectosService.actualizarPerfil(projectId, profile.id, body)
          : proyectosService.crearPerfil(projectId, body),
      "",
    );
    if (result?.ok && active.current) onSaved();
  }
  return (
    <section className="panel">
      <h3>{profile ? `Editar perfil: ${profile.nombre}` : "Agregar perfil"}</h3>
      <Resource resource={skills}>
        <form
          className="form-stack"
          aria-label={
            profile ? `Editar perfil ${profile.nombre}` : "Agregar perfil"
          }
          onSubmit={save}
        >
          <fieldset className="profile-editor-fields" disabled={action.pending}>
            <ProfileForm
              value={form}
              onChange={setForm}
              skills={skills.data || []}
            />
          </fieldset>
          {profile && (
            <p className="muted">
              Los cambios conservan las postulaciones y participaciones
              existentes. La compatibilidad se recalcula con las habilidades
              nuevas.
            </p>
          )}
          {validation && <Notice kind="error">{validation}</Notice>}
          <Feedback action={action} />
          <div className="actions">
            <button className="button" disabled={action.pending}>
              {action.pending ? "Guardando…" : "Guardar perfil"}
            </button>
            <button
              className="text-button"
              type="button"
              disabled={action.pending}
              onClick={onCancel}
            >
              Cancelar
            </button>
          </div>
        </form>
      </Resource>
      {(skills.loading || skills.error) && (
        <button className="text-button" type="button" onClick={onCancel}>
          Cancelar
        </button>
      )}
    </section>
  );
}
ProjectProfileEditor.propTypes = {
  projectId: PropTypes.string.isRequired,
  profile: PropTypes.object,
  onSaved: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
