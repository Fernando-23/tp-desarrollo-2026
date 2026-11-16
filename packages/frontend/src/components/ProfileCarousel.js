import React, { useId, useState } from "react";
import PropTypes from "prop-types";
import ProjectProfileSummary from "./ProjectProfileSummary";
import "./ProfileCarousel.css";

const Chevron = ({ direction }) => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d={direction === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);
Chevron.propTypes = { direction: PropTypes.oneOf(["prev", "next"]) };

// Muestra un perfil por vez para que todas las tarjetas tengan la misma altura.
// Todos los perfiles quedan en el DOM apilados en la misma celda: la caja mide lo que
// el más alto y no salta al cambiar. Los ocultos son inert (fuera del foco y del lector).
export default function ProfileCarousel({ profiles, projectTitle, personalized = false }) {
  const [index, setIndex] = useState(0);
  // El aviso para lectores de pantalla se anuncia solo después de que la persona navega.
  const [anuncio, setAnuncio] = useState("");
  const baseId = useId();
  const total = profiles.length;
  if (!total) return null;
  // Si la lista cambia (por ejemplo, con un filtro), el índice no queda fuera de rango.
  const actual = Math.min(index, total - 1);
  const varios = total > 1;
  const ir = (destino) => {
    const siguiente = (destino + total) % total;
    setIndex(siguiente);
    setAnuncio(`Perfil ${siguiente + 1} de ${total}: ${profiles[siguiente].nombre}`);
  };

  return (
    <section
      className={`profile-carousel${varios ? " has-controls" : ""}${personalized ? " is-personalized" : ""}`}
      aria-roledescription={varios ? "carrusel" : undefined}
      aria-label={`Perfiles de ${projectTitle}`}
      onKeyDown={(event) => {
        if (!varios || event.target.closest(".profile-carousel__slide")) return;
        if (event.key === "ArrowLeft") ir(actual - 1);
        else if (event.key === "ArrowRight") ir(actual + 1);
      }}
    >
      <div className="profile-carousel__stage">
        <div className="profile-carousel__slides">
          {profiles.map((profile, i) => (
            <div
              key={profile.id}
              id={`${baseId}-${i}`}
              className={`profile-carousel__slide${i === actual ? " is-active" : ""}`}
              role={varios ? "group" : undefined}
              aria-roledescription={varios ? "perfil" : undefined}
              aria-label={varios ? `${i + 1} de ${total}` : undefined}
              aria-hidden={i === actual ? undefined : true}
              inert={i === actual ? undefined : true}
            >
              <ProjectProfileSummary profile={profile} personalized={personalized} />
            </div>
          ))}
        </div>
        {varios && (
          <>
            <button
              type="button"
              className="profile-carousel__arrow is-prev"
              aria-label="Perfil anterior"
              onClick={() => ir(actual - 1)}
            >
              <span aria-hidden="true"><Chevron direction="prev" /></span>
            </button>
            <button
              type="button"
              className="profile-carousel__arrow is-next"
              aria-label="Perfil siguiente"
              onClick={() => ir(actual + 1)}
            >
              <span aria-hidden="true"><Chevron direction="next" /></span>
            </button>
          </>
        )}
      </div>
      {varios && (
        <div className="profile-carousel__dots">
          {profiles.map((profile, i) => (
            <button
              key={profile.id}
              type="button"
              className="profile-carousel__dot"
              aria-label={`Ver perfil ${i + 1} de ${total}: ${profile.nombre}`}
              aria-current={i === actual ? "true" : undefined}
              aria-controls={`${baseId}-${i}`}
              onClick={() => ir(i)}
            >
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{anuncio}</p>
    </section>
  );
}

ProfileCarousel.propTypes = {
  profiles: PropTypes.array.isRequired,
  projectTitle: PropTypes.string.isRequired,
  personalized: PropTypes.bool,
};
