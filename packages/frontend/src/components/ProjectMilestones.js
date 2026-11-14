import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { proyectosService } from "../services/proyectos";
import { useAction } from "../hooks/useResource";
import { useConfirm } from "../hooks/useConfirm";
import { Field, Notice, dateLabel } from "./UI";

const porcentajeError =
  "Ingresá un número entero entre 1 y 100, sin decimales.";

export default function ProjectMilestones({
  project,
  canManage,
  scope,
  onSaved,
  onReload,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState([]);
  const [baseVersion, setBaseVersion] = useState(0);
  const [validation, setValidation] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [draggedKey, setDraggedKey] = useState(null);
  const sequence = useRef(0);
  const drag = useRef(null);
  const active = useRef(false);
  const action = useAction();
  const { confirm, dialog } = useConfirm(`${scope}:${project.id}`);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const newRow = () => ({
    key: `nuevo-${++sequence.current}`,
    descripcion: "",
    porcentajeConcrecion: "",
  });
  function start(add) {
    const rows = project.hitos.map((hito) => ({
      ...hito,
      key: hito.id,
      porcentajeConcrecion: String(hito.porcentajeConcrecion),
    }));
    setDraft(add ? [...rows, newRow()] : rows);
    setBaseVersion(project.versionHitos);
    setValidation("");
    setAttempted(false);
    setNeedsReload(false);
    setAnnouncement("");
    setEditing(true);
  }
  function update(key, field, value) {
    setDraft((current) =>
      current.map((row) =>
        row.key === key ? { ...row, [field]: value } : row,
      ),
    );
  }
  function move(key, target) {
    if (action.pending) return;
    setDraft((current) => {
      const from = current.findIndex((row) => row.key === key);
      if (from < 0 || target < 0 || target >= current.length || target === from)
        return current;
      const next = [...current];
      const [row] = next.splice(from, 1);
      next.splice(target, 0, row);
      return next;
    });
    setAnnouncement(
      `Hito movido a la posición ${target + 1}. Los cambios todavía no están guardados.`,
    );
  }
  async function remove(row) {
    const accepted =
      !row.id ||
      (await confirm({
        title: "Quitar hito",
        message:
          "El hito se quitará del borrador. La eliminación se aplicará al guardar los cambios.",
        warning:
          "El avance se recalculará según el último hito que quede guardado.",
        confirmLabel: "Quitar hito",
        tone: "danger",
      }));
    if (accepted && active.current)
      setDraft((current) => current.filter((item) => item.key !== row.key));
  }
  async function reload() {
    if (
      (await confirm({
        title: "Recargar historial",
        message:
          "Se descartará este borrador y se cargarán los hitos guardados actualmente.",
        confirmLabel: "Recargar historial",
      })) &&
      active.current
    )
      onReload();
  }
  async function save(event) {
    event.preventDefault();
    if (action.pending) return;
    setValidation("");
    let previous = 0;
    const hitos = [];
    for (const [index, row] of draft.entries()) {
      const descripcion = row.descripcion.trim();
      if (descripcion.length < 3) {
        setValidation(
          `Hito ${index + 1}: la descripción debe tener al menos 3 caracteres.`,
        );
        return;
      }
      const raw = row.porcentajeConcrecion.trim();
      const porcentajeConcrecion = Number(raw);
      if (
        !/^\d+$/.test(raw) ||
        !Number.isInteger(porcentajeConcrecion) ||
        porcentajeConcrecion < 1 ||
        porcentajeConcrecion > 100
      ) {
        setValidation(`Hito ${index + 1}: ${porcentajeError}`);
        return;
      }
      if (porcentajeConcrecion <= previous) {
        setValidation(
          `El porcentaje del hito ${index + 1} debe ser mayor que el del hito ${index} (${previous} %). Revisá los porcentajes o el orden.`,
        );
        return;
      }
      previous = porcentajeConcrecion;
      hitos.push({
        ...(row.id ? { id: row.id } : {}),
        descripcion,
        porcentajeConcrecion,
      });
    }
    setAttempted(true);
    const result = await action.run(async () => {
      try {
        return await proyectosService.guardarHitos(project.id, {
          versionHitos: baseVersion,
          hitos,
        });
      } catch (error) {
        if (active.current && error.status === 409) setNeedsReload(true);
        throw error;
      }
    });
    if (result?.ok && active.current) {
      setEditing(false);
      onSaved();
    }
  }

  return (
    <>
      <h2>Los pasos que nos acercan al cambio</h2>
      {project.porcentajeAvance !== null && (
        <div className="progress-placeholder">
          <strong>{project.porcentajeAvance}% completado</strong>
          <p>Porcentaje registrado en el último hito del historial.</p>
          <progress
            aria-label="Avance del proyecto"
            value={project.porcentajeAvance}
            max="100"
          />
        </div>
      )}
      <div className="section-heading milestones-heading">
        <h3>Historial de hitos</h3>
        {canManage && !editing && (
          <div className="actions">
            {project.hitos.length > 0 && (
              <button
                className="button secondary"
                type="button"
                onClick={() => start(false)}
              >
                Editar hitos
              </button>
            )}
            <button
              className="button"
              type="button"
              onClick={() => start(true)}
            >
              Agregar hito
            </button>
          </div>
        )}
      </div>
      {canManage && editing ? (
        <form
          className="form-stack milestones-editor"
          aria-label="Editar hitos"
          onSubmit={save}
          noValidate
        >
          <p className="muted">
            Ordená los hitos arrastrándolos o usando las flechas. Podés
            modificar sus porcentajes antes de guardar. El avance público se
            mantiene hasta confirmar los cambios.
          </p>
          {(validation || (attempted && action.error)) && (
            <Notice kind="error">{validation || action.error}</Notice>
          )}
          <fieldset disabled={action.pending} className="milestones-fields">
            <ul className="milestones-draft">
              {draft.map((row, index) => (
                <li
                  key={row.key}
                  className={`milestone-draft${draggedKey === row.key ? " is-dragging" : ""}`}
                  role="group"
                  aria-label={`Hito ${index + 1}`}
                  onDragOver={(event) => {
                    if (drag.current) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (drag.current) move(drag.current, index);
                    drag.current = null;
                    setDraggedKey(null);
                  }}
                >
                  <div className="milestone-draft-heading">
                    <button
                      type="button"
                      className="milestone-drag"
                      aria-label={`Arrastrar hito ${index + 1}`}
                      draggable={!action.pending}
                      onDragStart={(event) => {
                        drag.current = row.key;
                        setDraggedKey(row.key);
                        if (event.dataTransfer) {
                          event.dataTransfer.setData("text/plain", row.key);
                          event.dataTransfer.effectAllowed = "move";
                        }
                      }}
                      onDragEnd={() => {
                        drag.current = null;
                        setDraggedKey(null);
                      }}
                    >
                      ⠿
                    </button>
                    <strong>Hito {index + 1}</strong>
                    <div className="actions">
                      <button
                        className="text-button"
                        type="button"
                        aria-label={`Subir hito ${index + 1}`}
                        disabled={index === 0}
                        onClick={() => move(row.key, index - 1)}
                      >
                        ↑
                      </button>
                      <button
                        className="text-button"
                        type="button"
                        aria-label={`Bajar hito ${index + 1}`}
                        disabled={index === draft.length - 1}
                        onClick={() => move(row.key, index + 1)}
                      >
                        ↓
                      </button>
                      <button
                        className="text-button danger"
                        type="button"
                        onClick={() => remove(row)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                  <Field
                    label="Descripción del hito"
                    value={row.descripcion}
                    onChange={(event) =>
                      update(row.key, "descripcion", event.target.value)
                    }
                  >
                    <textarea rows={3} />
                  </Field>
                  <Field
                    label="Porcentaje de concreción (%)"
                    type="text"
                    inputMode="numeric"
                    value={row.porcentajeConcrecion}
                    onChange={(event) =>
                      update(
                        row.key,
                        "porcentajeConcrecion",
                        event.target.value,
                      )
                    }
                    hint="Número entero del 1 al 100, sin decimales."
                  />
                </li>
              ))}
            </ul>
            {!draft.length && (
              <p>
                El historial quedará vacío al guardar. Podés agregar un hito o
                cancelar para conservar el anterior.
              </p>
            )}
            <button
              className="button secondary"
              type="button"
              onClick={() => setDraft((current) => [...current, newRow()])}
            >
              Agregar otro hito
            </button>
            <p className="muted" aria-live="polite">
              {announcement}
            </p>
            <div className="actions">
              <button className="button" type="submit">
                {action.pending ? "Guardando…" : "Guardar cambios"}
              </button>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setEditing(false);
                  setValidation("");
                }}
              >
                Cancelar
              </button>
              {needsReload && (
                <button className="text-button" type="button" onClick={reload}>
                  Recargar historial
                </button>
              )}
            </div>
          </fieldset>
        </form>
      ) : project.hitos.length ? (
        <ul className="record-list">
          {project.hitos.map((hito) => (
            <li key={hito.id}>
              <p>{hito.descripcion}</p>
              <small>
                <time dateTime={hito.fecha}>{dateLabel(hito.fecha)}</time>
                {" · "}
                {hito.porcentajeConcrecion}% de concreción
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p>Sin avances registrados.</p>
      )}
      {dialog}
    </>
  );
}
ProjectMilestones.propTypes = {
  project: PropTypes.object.isRequired,
  canManage: PropTypes.bool.isRequired,
  scope: PropTypes.string.isRequired,
  onSaved: PropTypes.func.isRequired,
  onReload: PropTypes.func.isRequired,
};
