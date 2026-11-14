import React, { useId } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";

export function PageHeader({ eyebrow, title, children, action }) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow || "CÓDIGO A VOLUNTAD"}</p>
        <h1>{title}</h1>
        {children && <p className="intro">{children}</p>}
      </div>
      {action}
    </header>
  );
}
PageHeader.propTypes = {
  eyebrow: PropTypes.string,
  title: PropTypes.string,
  children: PropTypes.node,
  action: PropTypes.node,
};

export function Notice({ children, kind = "info" }) {
  return (
    <div
      className={`notice ${kind}`}
      role={kind === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
Notice.propTypes = { children: PropTypes.node, kind: PropTypes.string };
export function Feedback({ action }) {
  return (
    <>
      {action.error && <Notice kind="error">{action.error}</Notice>}
      {action.success && <Notice kind="success">{action.success}</Notice>}
    </>
  );
}
Feedback.propTypes = { action: PropTypes.object.isRequired };
export function Loading() {
  return (
    <div className="loading" role="status">
      <span className="spinner" />
      Cargando información…
    </div>
  );
}
export function Resource({ resource, children }) {
  if (resource.loading) return <Loading />;
  if (resource.error)
    return (
      <Notice kind="error">
        {resource.error}{" "}
        <button type="button" className="text-button" onClick={resource.reload}>
          Reintentar
        </button>
      </Notice>
    );
  return children;
}
Resource.propTypes = {
  resource: PropTypes.object.isRequired,
  children: PropTypes.node,
};
export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-symbol" aria-hidden="true">
        ↗
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
Empty.propTypes = {
  title: PropTypes.string,
  children: PropTypes.node,
  action: PropTypes.node,
};
export function Field({ label, hint, children, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {props.required && <span aria-hidden="true"> *</span>}
      </label>
      {children ? (
        React.cloneElement(children, {
          id,
          "aria-describedby": hint ? `${id}-hint` : undefined,
          ...props,
        })
      ) : (
        <input
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...props}
        />
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
Field.propTypes = {
  label: PropTypes.string,
  hint: PropTypes.string,
  children: PropTypes.element,
  required: PropTypes.bool,
};
export function Check({ label, ...props }) {
  return (
    <label className="check">
      <input type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  );
}
Check.propTypes = { label: PropTypes.string };
export function Badge({ children, tone = "" }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
Badge.propTypes = { children: PropTypes.node, tone: PropTypes.string };
export function CuposBadge({ cupos }) {
  return <Badge tone={cupos === 0 ? "amber" : "green"}>
    {cupos === null ? "Cupos sin límite" : `${cupos} ${cupos === 1 ? "cupo disponible" : "cupos disponibles"}`}
  </Badge>;
}
CuposBadge.propTypes = { cupos: PropTypes.number };
export function Skills({ skills = [] }) {
  return (
    <div className="tags">
      {skills.map((skill) => (
        <Badge key={skill.codigo || skill}>
          {capitalize(skill.titulo || humanize(skill))}
        </Badge>
      ))}
    </div>
  );
}
Skills.propTypes = { skills: PropTypes.array };
export function SkillPicker({ label, skills, value, onChange }) {
  return (
    <fieldset className="skill-picker">
      <legend>{label}</legend>
      {skills.length ? (
        <div className="tags">
          {skills.map((skill) => (
            <Check
              key={skill.codigo}
              label={skill.titulo}
              checked={value.includes(skill.codigo)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...value, skill.codigo]
                    : value.filter((code) => code !== skill.codigo),
                )
              }
            />
          ))}
        </div>
      ) : (
        <p>No hay habilidades disponibles en el catálogo.</p>
      )}
    </fieldset>
  );
}
SkillPicker.propTypes = {
  label: PropTypes.string,
  skills: PropTypes.array.isRequired,
  value: PropTypes.array.isRequired,
  onChange: PropTypes.func.isRequired,
};
export function ActorRequired({ tipo, children }) {
  return (
    <Empty
      title={
        tipo === "colectivo"
          ? "Ingresá con tu colectivo"
          : "Ingresá a tu espacio"
      }
      action={
        <Link className="button" to="/espacio">
          Ingresar
        </Link>
      }
    >
      {children || "Iniciá sesión para continuar."}
    </Empty>
  );
}
ActorRequired.propTypes = { tipo: PropTypes.string, children: PropTypes.node };
export const humanize = (value) =>
  String(value || "")
    .toLowerCase()
    .replaceAll("_", " ");
export const capitalize = (value) =>
  String(value || "").replace(/^./, (letter) => letter.toUpperCase());
export const personName = (person) =>
  person.nombreFantasia ||
  [person.nombre, person.apellido].filter(Boolean).join(" ") ||
  person.cuentas?.[0]?.nombreUsuario ||
  "Persona colaboradora";
export const dateLabel = (value) =>
  value
    ? new Date(value).toLocaleDateString("es-AR", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Sin fecha";
export const isSearchOpen = (project) =>
  project.estado !== "CERRADO" &&
  project.busquedaAbierta &&
  (!project.busquedaAbiertaHasta ||
    new Date(project.busquedaAbiertaHasta) > new Date());
export function ExternalLink({ href, children }) {
  if (!/^https?:\/\//i.test(href || ""))
    return <span>Enlace no disponible</span>;
  return (
    <a
      className="external-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children} <span aria-hidden="true">↗</span>
    </a>
  );
}
ExternalLink.propTypes = { href: PropTypes.string, children: PropTypes.node };
