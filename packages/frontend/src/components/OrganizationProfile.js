import React, { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { colectivosService } from "../services/api";
import { useAction } from "../hooks/useResource";
import { Feedback, Field, capitalize, humanize } from "./UI";

const locationName = (value) =>
  humanize(value).split(" ").map(capitalize).join(" ");

export default function OrganizationProfile({ organization, onSaved, onEdit }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const action = useAction();
  const update = (key) => (event) =>
    setForm({ ...form, [key]: event.target.value });

  function edit() {
    setForm({
      nombre: organization.nombre,
      descripcion: organization.descripcion,
      ciudad: organization.ciudad || "",
    });
    setEditing(true);
    setShowFeedback(false);
    onEdit();
  }

  async function save(event) {
    event.preventDefault();
    setShowFeedback(true);
    const result = await action.run(() =>
      colectivosService.actualizar(organization.id, form),
    );
    if (result?.ok) {
      setEditing(false);
      onSaved(result.data);
    }
  }

  return (
    <>
      <section className="panel" aria-label="Datos del colectivo">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              {humanize(organization.tipo?.nombre) || "Colectivo"}
            </p>
            <h2>{organization.nombre}</h2>
          </div>
          {!editing && (
            <button className="button secondary" onClick={edit}>
              Editar datos
            </button>
          )}
        </div>
        {!editing && <p>{organization.descripcion}</p>}
        <dl className="organization-details">
          <div>
            <dt>País</dt>
            <dd>{locationName(organization.pais) || "No informado"}</dd>
          </div>
          <div>
            <dt>Provincia</dt>
            <dd>{locationName(organization.provincia) || "No informada"}</dd>
          </div>
          {!editing && (
            <div>
              <dt>Ciudad</dt>
              <dd>{organization.ciudad || "No informada"}</dd>
            </div>
          )}
        </dl>
        {editing && (
          <form
            className="form-stack"
            aria-label="Editar colectivo"
            onSubmit={save}
          >
            <Field
              label="Nombre del colectivo"
              required
              minLength={3}
              autoFocus
              value={form.nombre}
              onChange={update("nombre")}
              disabled={action.pending}
            />
            <Field
              label="Descripción"
              hint="Contá qué causa los mueve y cómo contribuyen a la comunidad."
              required
              minLength={10}
              value={form.descripcion}
              onChange={update("descripcion")}
              disabled={action.pending}
            >
              <textarea rows={4} />
            </Field>
            <Field
              label="Ciudad (opcional)"
              hint="Podés dejarla vacía si preferís no indicarla."
              minLength={3}
              value={form.ciudad}
              onChange={update("ciudad")}
              disabled={action.pending}
            />
            {showFeedback && <Feedback action={action} />}
            <div className="actions">
              <button className="button" disabled={action.pending}>
                {action.pending ? "Guardando…" : "Guardar cambios"}
              </button>
              <button
                className="text-button"
                type="button"
                disabled={action.pending}
                onClick={() => setEditing(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </section>
      <section className="panel" aria-label="Proyectos del colectivo">
        <h2>Tu colectivo en acción</h2>
        <p>Conectá tu causa con personas que quieran aportar.</p>
        <div className="actions">
          <Link className="button" to="/proyectos/nuevo">
            Crear un proyecto ↗
          </Link>
          <Link className="button secondary" to="/mis-proyectos">
            Ver mis proyectos
          </Link>
        </div>
      </section>
    </>
  );
}

OrganizationProfile.propTypes = {
  organization: PropTypes.object.isRequired,
  onSaved: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
};
