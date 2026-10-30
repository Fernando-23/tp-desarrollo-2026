import React, { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { habilidadesService } from "../services/api";
import { useResource } from "../hooks/useResource";
import { Check, Field, Resource, SkillPicker } from "./UI";

export const emptyProfile = {
  nombre: "",
  descripcion: "",
  cantidadHoras: 4,
  unidadCompromiso: "HORAS_SEMANALES",
  limiteColaboraciones: "",
  modalidadesColaboracion: ["GRATUITA"],
  habilidadesRequeridas: [],
  habilidadesOpcionales: [],
};
export function profilePayload(form) {
  return {
    nombre: form.nombre,
    descripcion: form.descripcion,
    cantidadHoras: Number(form.cantidadHoras),
    unidadCompromiso: form.unidadCompromiso,
    limiteColaboraciones:
      form.limiteColaboraciones === "" || form.limiteColaboraciones == null
        ? null
        : Number(form.limiteColaboraciones),
    modalidadesColaboracion: form.modalidadesColaboracion,
    habilidadesRequeridas: form.habilidadesRequeridas,
    habilidadesOpcionales: form.habilidadesOpcionales,
  };
}
export default function ProfileForm({ value, onChange }) {
  const skills = useResource(
    useCallback((signal) => habilidadesService.listar(signal), []),
  );
  const [showOptional, setShowOptional] = useState(
    value.habilidadesOpcionales.length > 0,
  );
  const update = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <div className="form-stack">
      <Field
        label="Nombre del rol"
        minLength={3}
        required
        value={value.nombre}
        onChange={update("nombre")}
        placeholder="Desarrollo frontend"
      />
      <Field
        label="Descripción del rol"
        minLength={10}
        required
        value={value.descripcion}
        onChange={update("descripcion")}
      >
        <textarea rows={3} />
      </Field>
      <div className="form-grid">
        <Field
          label="Horas de dedicación"
          type="number"
          min="1"
          step="1"
          required
          value={value.cantidadHoras}
          onChange={update("cantidadHoras")}
        />
        <Field
          label="Frecuencia"
          value={value.unidadCompromiso}
          onChange={update("unidadCompromiso")}
        >
          <select>
            <option value="HORAS_SEMANALES">Horas semanales</option>
            <option value="HORAS_MENSUALES">Horas mensuales</option>
            <option value="HORAS_TOTALES">Horas totales</option>
          </select>
        </Field>
        <Field
          label="Cupo (opcional)"
          type="number"
          min="1"
          step="1"
          value={value.limiteColaboraciones ?? ""}
          onChange={update("limiteColaboraciones")}
          hint="Dejalo vacío para no limitar las aceptaciones."
        />
      </div>
      <fieldset className="skill-picker">
        <legend>Modalidades de colaboración (al menos una)</legend>
        {[
          ["GRATUITA", "Voluntaria"],
          ["CON_INCENTIVO_ECONOMICO", "Con incentivo económico"],
          ["CON_POSIBILIDAD_CONTRATACION", "Con posibilidad de contratación"],
        ].map(([code, label]) => (
          <Check
            key={code}
            label={label}
            checked={value.modalidadesColaboracion.includes(code)}
            onChange={(e) =>
              onChange({
                ...value,
                modalidadesColaboracion: e.target.checked
                  ? [...value.modalidadesColaboracion, code]
                  : value.modalidadesColaboracion.filter(
                      (item) => item !== code,
                    ),
              })
            }
          />
        ))}
      </fieldset>
      <Resource resource={skills}>
        <SkillPicker
          label="Habilidades requeridas (al menos una)"
          skills={skills.data || []}
          value={value.habilidadesRequeridas}
          onChange={(habilidadesRequeridas) =>
            onChange({ ...value, habilidadesRequeridas })
          }
        />
        <Check
          label="Agregar habilidades opcionales"
          checked={showOptional}
          onChange={(e) => setShowOptional(e.target.checked)}
        />
        {showOptional && (
          <SkillPicker
            label="Habilidades opcionales"
            skills={skills.data || []}
            value={value.habilidadesOpcionales}
            onChange={(habilidadesOpcionales) =>
              onChange({ ...value, habilidadesOpcionales })
            }
          />
        )}
      </Resource>
    </div>
  );
}
ProfileForm.propTypes = {
  value: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
};
