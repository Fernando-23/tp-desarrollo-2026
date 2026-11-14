import React, { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { habilidadesService } from "../services/habilidades";
import { useResource } from "../hooks/useResource";
import { Check, Field } from "./UI";

export const emptyProjectFilters = {
  q: "",
  habilidades: [],
  modalidad: "",
  orden: "recientes",
  abiertos: false,
  compatibles: false,
};
const normalize = (filters) => ({
  ...filters,
  q: filters.q.trim(),
  habilidades: [...new Set(filters.habilidades)].sort(),
});

export default function ProjectFilters({
  applied,
  onSearch,
  isCollaborator,
  isOrganization,
  loading,
}) {
  const [form, setForm] = useState(applied);
  const [skillQuery, setSkillQuery] = useState("");
  const skills = useResource(
    useCallback((signal) => habilidadesService.listar(signal), []),
  );
  useEffect(() => {
    setForm(applied);
  }, [applied]);
  const update = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const dirty =
    JSON.stringify(normalize(form)) !== JSON.stringify(normalize(applied));
  const catalog = skills.data || [];
  const visibleSkills = catalog.filter((h) =>
    h.titulo
      .toLocaleLowerCase()
      .includes(skillQuery.trim().toLocaleLowerCase()),
  );

  function submit(event) {
    event.preventDefault();
    if (loading && !dirty) return;
    const next = normalize(form);
    setForm(next);
    onSearch(next);
  }

  return (
    <form
      className="panel project-search"
      aria-label="Filtros de proyectos"
      onSubmit={submit}
    >
      <div className="project-search-heading">
        <div>
          <p className="eyebrow">{isOrganization ? "PROYECTOS DE LA COMUNIDAD" : "ENCONTRÁ DÓNDE APORTAR"}</p>
          <h3>{isOrganization ? "Explorá proyectos publicados" : "Buscá tu próximo proyecto"}</h3>
        </div>
        <span>Elegí tus filtros y presioná Buscar.</span>
      </div>
      <Field
        label="Buscar proyectos"
        type="search"
        placeholder="Nombre, causa o habilidad…"
        value={form.q}
        onChange={update("q")}
      />
      <div className="project-search-grid">
        <div className="project-skill-field">
          <span>Habilidades</span>
          <details className="project-skill-menu">
            <summary>
              {form.habilidades.length
                ? `${form.habilidades.length} seleccionadas`
                : "Todas las habilidades"}
            </summary>
            <div className="project-skill-options">
              <Field
                label="Buscar habilidades"
                value={skillQuery}
                onChange={(event) => setSkillQuery(event.target.value)}
              />
              {skills.loading ? (
                <p>Cargando habilidades…</p>
              ) : skills.error ? (
                <div>
                  <p>No se pudieron cargar las habilidades.</p>
                  <button
                    className="text-button"
                    type="button"
                    onClick={skills.reload}
                  >
                    Reintentar habilidades
                  </button>
                </div>
              ) : visibleSkills.length ? (
                visibleSkills.map((h) => (
                  <Check
                    key={h.codigo}
                    label={h.titulo}
                    checked={form.habilidades.includes(h.codigo)}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setForm((current) => ({
                        ...current,
                        habilidades: checked
                          ? [...current.habilidades, h.codigo]
                          : current.habilidades.filter(
                              (codigo) => codigo !== h.codigo,
                            ),
                      }));
                    }}
                  />
                ))
              ) : (
                <p>
                  {catalog.length
                    ? "No hay habilidades con ese nombre."
                    : "No hay habilidades disponibles."}
                </p>
              )}
            </div>
          </details>
        </div>
        <Field
          label="Modalidad"
          value={form.modalidad}
          onChange={update("modalidad")}
        >
          <select>
            <option value="">Todas las modalidades</option>
            <option value="GRATUITA">Gratuita</option>
            <option value="CON_INCENTIVO_ECONOMICO">
              Con incentivo económico
            </option>
            <option value="CON_POSIBILIDAD_CONTRATACION">
              Con posibilidad de contratación
            </option>
          </select>
        </Field>
        <Field
          label="Ordenar por"
          value={form.orden}
          onChange={update("orden")}
        >
          <select>
            <option value="recientes">Más recientes primero</option>
            <option value="antiguos">Más antiguos primero</option>
          </select>
        </Field>
      </div>
      {form.habilidades.length > 0 && (
        <div className="tags project-selected-skills">
          {form.habilidades.map((codigo) => (
            <button
              className="badge"
              type="button"
              key={codigo}
              aria-label={`Quitar ${catalog.find((h) => h.codigo === codigo)?.titulo || codigo}`}
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  habilidades: current.habilidades.filter((h) => h !== codigo),
                }))
              }
            >
              {catalog.find((h) => h.codigo === codigo)?.titulo || codigo}{" "}
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      <div className="project-search-checks">
        <Check
          label="Con búsqueda abierta"
          checked={form.abiertos}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              abiertos: event.target.checked,
            }))
          }
        />
        {isCollaborator && (
          <Check
            label="Compatibles conmigo"
            checked={form.compatibles}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                compatibles: event.target.checked,
              }))
            }
          />
        )}
      </div>
      <div className="project-search-actions">
        <span className="project-search-pending" aria-live="polite">
          {dirty ? "Cambios sin aplicar" : ""}
        </span>
        <button
          className="text-button"
          type="button"
          onClick={() => {
            setForm({ ...emptyProjectFilters });
            setSkillQuery("");
          }}
        >
          Limpiar filtros
        </button>
        <button className="button" type="submit" disabled={loading && !dirty}>
          {loading && !dirty ? "Buscando…" : "Buscar"}{" "}
          <span aria-hidden="true">↗</span>
        </button>
      </div>
    </form>
  );
}
ProjectFilters.propTypes = {
  applied: PropTypes.object.isRequired,
  onSearch: PropTypes.func.isRequired,
  isCollaborator: PropTypes.bool,
  isOrganization: PropTypes.bool,
  loading: PropTypes.bool,
};
