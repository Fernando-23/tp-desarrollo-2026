import React, { useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { postulacionesService } from "../services/postulaciones";
import { useAction } from "../hooks/useAction";
import { Feedback, Field, Notice } from "./UI";

function ApplicationFields({ personaId, projectId, profile, onSent, onRejected, onCancel }) {
  const [anonymous, setAnonymous] = useState(false);
  const action = useAction();
  const active = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    const result = await action.run(() => postulacionesService.crear(personaId, {
      proyectoId: projectId, perfilId: profile.id, esAnonima: anonymous,
    }));
    if (!active.current || !result) return;
    if (result.ok) onSent();
    // Si fue rechazada (por ejemplo, porque ya existía una), quien la contiene puede actualizar su estado.
    else onRejected?.();
  }

  return (
    <form className="form-stack" aria-label={`Postularme a ${profile.nombre}`} onSubmit={submit}>
      <p>Tu postulación quedará pendiente de revisión. Necesitás al menos una de las habilidades requeridas del perfil.</p>
      <Field label="¿Querés que tu contribución sea anónima?" value={String(anonymous)} onChange={event => setAnonymous(event.target.value === "true")} disabled={action.pending} autoFocus>
        <select>
          <option value="false">No, mostrar mi participación</option>
          <option value="true">Sí, participar de forma anónima</option>
        </select>
      </Field>
      <p className="muted">Si elegís participar de forma anónima, tu identidad no se mostrará en el proyecto público. Al aceptar tu postulación, el colectivo podrá ver tu identidad y tus datos de contacto.</p>
      <Feedback action={action} />
      <div className="actions">
        <button className="button" aria-busy={action.pending} disabled={action.pending || Boolean(action.error)}>
          {action.pending ? "Enviando…" : "Confirmar postulación"}
        </button>
        <button className="text-button" type="button" disabled={action.pending} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

ApplicationFields.propTypes = {
  personaId: PropTypes.string.isRequired,
  projectId: PropTypes.string.isRequired,
  profile: PropTypes.object.isRequired,
  onSent: PropTypes.func.isRequired,
  onRejected: PropTypes.func,
  onCancel: PropTypes.func.isRequired,
};

export default function ApplicationForm({ personaId, projectId, profile, onRejected }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const trigger = useRef(null);

  if (sent) return (
    <>
      <Notice kind="success">Tu postulación fue enviada. El colectivo la revisará a la brevedad.</Notice>
      <Link to="/postulaciones">Ver Mis postulaciones</Link>
    </>
  );

  return (
    <>
      {!open && <button ref={trigger} className="button" onClick={() => setOpen(true)}>Postularme</button>}
      {open && <ApplicationFields personaId={personaId} projectId={projectId} profile={profile} onSent={() => setSent(true)} onRejected={onRejected} onCancel={() => {
        setOpen(false);
        // El disparador vuelve a montarse al cancelar el formulario.
        requestAnimationFrame(() => trigger.current?.focus());
      }} />}
    </>
  );
}

ApplicationForm.propTypes = {
  personaId: PropTypes.string.isRequired,
  projectId: PropTypes.string.isRequired,
  profile: PropTypes.object.isRequired,
  onRejected: PropTypes.func,
};
