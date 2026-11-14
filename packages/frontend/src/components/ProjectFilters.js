import React, { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { habilidadesService } from "../services/habilidades";
import { useResource } from "../hooks/useResource";
import { Check, Field } from "./UI";
import SkillSelector from "./SkillSelector";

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
  const [skillVersion, setSkillVersion] = useState(0);
  const skills = useResource(
    useCallback((signal) => habilidadesService.listar(signal), []),
  );
  useEffect(() => {
    setForm(applied);
    setSkillVersion(current => current + 1);
  }, [applied]);
  const update = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const dirty =
    JSON.stringify(normalize(form)) !== JSON.stringify(normalize(applied));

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
        <SkillSelector key={skillVersion} label="Habilidades" emptyLabel="Todas las habilidades"
          skills={skills.data || []} value={form.habilidades}
          onChange={habilidades => setForm(current => ({ ...current, habilidades }))}
          loading={skills.loading} error={skills.error} onRetry={skills.reload} />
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
            setSkillVersion(current => current + 1);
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
