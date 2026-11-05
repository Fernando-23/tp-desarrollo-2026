import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { proyectosService } from "../services/proyectos";
import { useAction } from "../hooks/useResource";
import { Feedback, Field, Notice } from "./UI";

const labels = {
  titulo: "Título",
  descripcion: "Descripción",
  enlaceCodigoFuente: "Enlace al código fuente",
  enlaceSistemaEnFuncionamiento: "Enlace al sistema",
};

export default function ProjectEditForm({
  project,
  colectivoId,
  onSaved,
  onCancel,
}) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(
      Object.keys(labels).map((campo) => [campo, project[campo] || ""]),
    ),
  );
  const [fieldErrors, setFieldErrors] = useState([]);
  const action = useAction();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const changes = Object.fromEntries(
    Object.entries(form)
      .map(([campo, valor]) => [campo, valor.trim()])
      .filter(([campo, valor]) => valor !== (project[campo] ?? "")),
  );
  const update = (campo) => (event) =>
    setForm({ ...form, [campo]: event.target.value });

  async function save(event) {
    event.preventDefault();
    if (!Object.keys(changes).length) return;
    setFieldErrors([]);
    const result = await action.run(async () => {
      try {
        return await proyectosService.actualizar(
          project.id,
          changes,
          colectivoId,
        );
      } catch (error) {
        if (active.current) setFieldErrors(error.errores || []);
        throw error;
      }
    });
    if (result?.ok && active.current) onSaved();
  }

  return (
    <section className="panel">
      <h2>Editar datos del proyecto</h2>
      <form className="form-stack" aria-label="Editar proyecto" onSubmit={save}>
        <Field
          label={labels.titulo}
          required
          minLength={3}
          autoFocus
          value={form.titulo}
          onChange={update("titulo")}
          disabled={action.pending}
        />
        <Field
          label={labels.descripcion}
          required
          minLength={10}
          value={form.descripcion}
          onChange={update("descripcion")}
          disabled={action.pending}
        >
          <textarea rows={4} />
        </Field>
        <Field
          label={labels.enlaceCodigoFuente}
          required={!!project.enlaceCodigoFuente}
          type="url"
          pattern="https?://.+"
          hint="Usá una dirección http:// o https://."
          value={form.enlaceCodigoFuente}
          onChange={update("enlaceCodigoFuente")}
          disabled={action.pending}
        />
        <Field
          label={labels.enlaceSistemaEnFuncionamiento}
          required={!!project.enlaceSistemaEnFuncionamiento}
          type="url"
          pattern="https?://.+"
          hint="Usá una dirección http:// o https://."
          value={form.enlaceSistemaEnFuncionamiento}
          onChange={update("enlaceSistemaEnFuncionamiento")}
          disabled={action.pending}
        />
        <Feedback action={action} />
        {fieldErrors.length > 0 && (
          <Notice kind="error">
            <ul>
              {fieldErrors.map((error, index) => (
                <li key={`${error.campo}-${index}`}>
                  {labels[error.campo] || error.campo || "Proyecto"}:{" "}
                  {error.mensaje}
                </li>
              ))}
            </ul>
          </Notice>
        )}
        <div className="actions">
          <button
            className="button"
            disabled={action.pending || !Object.keys(changes).length}
          >
            {action.pending ? "Guardando…" : "Guardar cambios"}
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
    </section>
  );
}

ProjectEditForm.propTypes = {
  project: PropTypes.object.isRequired,
  colectivoId: PropTypes.string.isRequired,
  onSaved: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
