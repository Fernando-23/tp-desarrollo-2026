import React from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Badge, Skills, personName } from "./UI";
import "./CollaboratorCard.css";

export default function CollaboratorCard({ person, detailSearch = "", compatible = false, canMessage = false, searchOpen = true, onMessage, selectable = false, selected = false, onSelect }) {
  const coincidence = compatible ? person.coincidencia : null;
  const name = personName(person);
  const href = `/comunidad/${encodeURIComponent(person.id)}${detailSearch ? `?${detailSearch}` : ""}`;
  return (
    <article className="panel collaborator-card">
      {selectable && <label className="collaborator-card__selection">
        <input type="checkbox" checked={selected} disabled={!person.aceptaMensajeriaInterna || !searchOpen} onChange={onSelect} />
        Seleccionar a {name}
      </label>}
      <div className="collaborator-card__header">
        <span className="avatar large" aria-hidden="true">{name.slice(0, 2).toUpperCase()}</span>
        <div>
          <h2><Link to={href}>{name}</Link></h2>
          {person.pronombres?.length > 0 && <p className="muted">{person.pronombres.join(" / ")}</p>}
        </div>
      </div>
      <p className="collaborator-card__presentation">{person.presentacion?.trim() || "Sin presentación."}</p>
      {coincidence ? (
        <section className={`collaborator-match collaborator-match--${coincidence.nivel.toLowerCase()}`} aria-label={`Compatibilidad de ${name}`}>
          <div className="collaborator-match__heading">
            <h3>Compatibilidad con este perfil</h3>
            <Badge tone={coincidence.nivel === "TOTAL" ? "green" : "amber"}>Coincidencia {coincidence.nivel}</Badge>
          </div>
          <p>Cubre {coincidence.cantidadCoincidentes} de {coincidence.cantidadRequeridas} habilidades requeridas.</p>
          <h4>Requeridas coincidentes</h4>
          <Skills skills={coincidence.habilidadesCoincidentes} />
          {coincidence.habilidadesFaltantes.length > 0 && <>
            <h4>Requeridas que faltan</h4>
            <Skills skills={coincidence.habilidadesFaltantes} />
          </>}
          <h4>Opcionales cubiertas: {coincidence.cantidadOpcionalesCoincidentes}</h4>
          {coincidence.habilidadesOpcionalesCoincidentes.length > 0
            ? <Skills skills={coincidence.habilidadesOpcionalesCoincidentes} />
            : <p className="muted">Sin opcionales cubiertas.</p>}
        </section>
      ) : <Skills skills={person.habilidades} />}
      <div className="collaborator-card__footer">
        <Badge tone={person.aceptaMensajeriaInterna ? "green" : ""}>{person.aceptaMensajeriaInterna ? "Acepta mensajes internos" : "Mensajería no habilitada"}</Badge>
        {canMessage && !person.aceptaMensajeriaInterna && <p className="muted">Esta persona no acepta mensajes internos.</p>}
        {canMessage && !searchOpen && <p className="muted">La búsqueda está cerrada. No se pueden enviar invitaciones para este perfil.</p>}
        <div className="actions">
          {canMessage && <button className="button" type="button" disabled={!person.aceptaMensajeriaInterna || !searchOpen} onClick={onMessage}>Enviar mensaje</button>}
          <Link className="button secondary" to={href}>Ver perfil</Link>
        </div>
      </div>
    </article>
  );
}

CollaboratorCard.propTypes = {
  person: PropTypes.object.isRequired,
  detailSearch: PropTypes.string,
  compatible: PropTypes.bool,
  canMessage: PropTypes.bool,
  searchOpen: PropTypes.bool,
  onMessage: PropTypes.func,
  selectable: PropTypes.bool,
  selected: PropTypes.bool,
  onSelect: PropTypes.func,
};
