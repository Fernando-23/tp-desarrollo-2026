import React from "react";
import PropTypes from "prop-types";
import { Badge, CuposBadge, humanize } from "./UI";
import "./ProjectProfileSummary.css";

const modalityLabels = {
  GRATUITA: "Gratuita",
  CON_INCENTIVO_ECONOMICO: "Con incentivo económico",
  CON_POSIBILIDAD_CONTRATACION: "Con posibilidad de contratación",
};

export default function ProjectProfileSummary({ profile, personalized = false }) {
  const coincidence = profile.coincidencia;
  return (
    <section className="project-profile-summary" aria-label={`Perfil ${profile.nombre}`}>
      <div className="profile-summary-header">
        <h3>{profile.nombre}</h3>
        <CuposBadge cupos={profile.cuposDisponibles} />
      </div>
      <dl className="profile-summary-details">
        <div>
          <dt>Dedicación</dt>
          <dd>{profile.cantidadHoras} {humanize(profile.unidadCompromiso)}</dd>
        </div>
        <div>
          <dt>Modalidad</dt>
          <dd className="profile-summary-modalities">
            {profile.modalidadesColaboracion.map(modality => (
              <span key={modality}>{modalityLabels[modality]}</span>
            ))}
          </dd>
        </div>
      </dl>
      {personalized && (
        <div className={`profile-summary-match profile-summary-match--${coincidence?.nivel.toLowerCase() || "none"}`}>
          <div className="profile-summary-match-heading">
            <span>Tu compatibilidad</span>
            {coincidence ? (
              <Badge tone={coincidence.nivel === "TOTAL" ? "green" : "amber"}>
                Coincidencia {coincidence.nivel}
              </Badge>
            ) : <Badge>Sin coincidencia</Badge>}
          </div>
          {coincidence && (
            <>
              <p className="profile-summary-coverage">Cubrís {coincidence.cantidadCoincidentes} de {coincidence.cantidadRequeridas} habilidades requeridas.</p>
              {coincidence.nivel === "PARCIAL" && (
                <p className="profile-summary-missing">Te {coincidence.habilidadesFaltantes.length === 1 ? "falta" : "faltan"}: {coincidence.habilidadesFaltantes.map(habilidad => habilidad.titulo).join(", ")}.</p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

ProjectProfileSummary.propTypes = {
  profile: PropTypes.object.isRequired,
  personalized: PropTypes.bool,
};
