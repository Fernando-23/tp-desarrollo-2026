import React from "react";
import PropTypes from "prop-types";
import { urlRed } from "../utils/social";

export default function SocialProfiles({ cuentas = [], redesSociales = [] }) {
  const redes = [...cuentas, ...redesSociales].map(red => ({ ...red, enlace: urlRed(red) })).filter(red => red.enlace);
  if (!redes.length) return null;
  return (
    <section className="panel" aria-label="Redes sociales">
      <h2>Redes sociales y enlaces</h2>
      <div className="actions">
        {redes.map(red => (
          <a className="button small secondary" key={`${red.tipo}:${red.enlace}`} href={red.enlace} target="_blank" rel="noopener noreferrer">
            {red.tipo === "X" ? "X / Twitter" : red.tipo.charAt(0) + red.tipo.slice(1).toLowerCase()} ↗
          </a>
        ))}
      </div>
    </section>
  );
}
SocialProfiles.propTypes = { cuentas: PropTypes.array, redesSociales: PropTypes.array };
