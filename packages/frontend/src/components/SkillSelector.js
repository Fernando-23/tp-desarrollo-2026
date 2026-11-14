import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import "./SkillSelector.css";

const PAGE_SIZE = 20;
const normalizeSearch = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();

export default function SkillSelector({
  label, skills, value, onChange, emptyLabel = "Seleccionar habilidades",
  loading = false, error = "", onRetry, disabled = false,
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const root = useRef(null);
  const details = useRef(null);
  const summary = useRef(null);
  const input = useRef(null);
  const pointerDown = useRef(false);
  const id = useId();
  const catalog = useMemo(() => [...new Map(skills.map(skill => [skill.codigo, skill])).values()]
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" }))
    .map(skill => ({ ...skill, search: normalizeSearch(skill.titulo) })), [skills]);
  const names = useMemo(() => new Map(catalog.map(skill => [skill.codigo, skill.titulo])), [catalog]);
  const selected = useMemo(() => new Set(value), [value]);
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  const matches = catalog.filter(skill => terms.every(term => skill.search.includes(term)));

  useEffect(() => {
    const beginPointer = () => { pointerDown.current = true; };
    const cancelPointer = () => { pointerDown.current = false; };
    const closeOutside = event => {
      pointerDown.current = false;
      if (!root.current?.contains(event.target) && details.current) details.current.open = false;
    };
    document.addEventListener("pointerdown", beginPointer);
    document.addEventListener("pointercancel", cancelPointer);
    document.addEventListener("click", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", beginPointer);
      document.removeEventListener("pointercancel", cancelPointer);
      document.removeEventListener("click", closeOutside);
    };
  }, []);

  function toggle(code, checked) {
    onChange(checked ? [...new Set([...selected, code])] : [...selected].filter(item => item !== code));
  }

  function closeWithKeyboard(event) {
    pointerDown.current = false;
    if (event.key === "Escape" && details.current.open) {
      event.preventDefault();
      event.stopPropagation();
      details.current.open = false;
      summary.current.focus();
    }
  }

  return (
    <fieldset className="skill-selector" ref={root} disabled={disabled} onKeyDown={closeWithKeyboard}
      onBlur={event => {
        // El clic exterior debe terminar antes de cerrar, porque el panel ocupa lugar en el formulario.
        if (!pointerDown.current && event.relatedTarget instanceof Element && !event.currentTarget.contains(event.relatedTarget)) details.current.open = false;
      }}>
      <legend>{label}</legend>
      {selected.size > 0 && (
        <div className="skill-selector-selection" role="group" aria-label="Habilidades seleccionadas">
          {[...selected].map(code => (
            <button key={code} type="button" className="skill-selector-chip"
              aria-label={`Quitar ${names.get(code) || code}`} onClick={() => toggle(code, false)}>
              {names.get(code) || code}<span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      <details ref={details} className="skill-selector-menu" onToggle={event => {
        if (event.currentTarget.open) input.current?.focus();
      }}>
        <summary ref={summary} tabIndex={disabled ? -1 : undefined} onClick={event => { if (disabled) event.preventDefault(); }}>
          {selected.size ? `${selected.size} ${selected.size === 1 ? "seleccionada" : "seleccionadas"}` : emptyLabel}
        </summary>
        <div className="skill-selector-panel" id={`${id}-options`}>
          <label htmlFor={`${id}-search`}>Buscar habilidades</label>
          <input ref={input} id={`${id}-search`} type="text" inputMode="search" autoComplete="off"
            placeholder="Escribí el nombre de una habilidad…" value={query}
            aria-controls={`${id}-options`} onChange={event => { setQuery(event.target.value); setLimit(PAGE_SIZE); }}
            onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} />
          {loading ? <p role="status">Cargando habilidades…</p> : error ? (
            <div>
              <p role="alert">No se pudieron cargar las habilidades.</p>
              {onRetry && <button className="text-button" type="button" onClick={onRetry}>Reintentar habilidades</button>}
            </div>
          ) : matches.length ? (
            <>
              <p className="skill-selector-count" aria-live="polite">Mostrando {Math.min(limit, matches.length)} de {matches.length} habilidades.</p>
              <div className="skill-selector-options">
                {matches.slice(0, limit).map(skill => (
                  <button key={skill.codigo} type="button" className="skill-selector-option"
                    role="checkbox" aria-checked={selected.has(skill.codigo)}
                    onClick={() => toggle(skill.codigo, !selected.has(skill.codigo))}>
                    <span>{skill.titulo}</span>
                  </button>
                ))}
                {limit < matches.length && (
                  <button type="button" className="text-button" onClick={() => setLimit(current => current + PAGE_SIZE)}>Mostrar más habilidades</button>
                )}
              </div>
            </>
          ) : <p>{catalog.length ? "No hay habilidades con ese nombre." : "No hay habilidades disponibles en el catálogo."}</p>}
        </div>
      </details>
    </fieldset>
  );
}

SkillSelector.propTypes = {
  label: PropTypes.string.isRequired,
  skills: PropTypes.array.isRequired,
  value: PropTypes.array.isRequired,
  onChange: PropTypes.func.isRequired,
  emptyLabel: PropTypes.string,
  loading: PropTypes.bool,
  error: PropTypes.string,
  onRetry: PropTypes.func,
  disabled: PropTypes.bool,
};
