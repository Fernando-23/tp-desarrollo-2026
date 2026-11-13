import React, { useState } from "react";
import PropTypes from "prop-types";

export default function ShareProject({ project }) {
  const [copiado, setCopiado] = useState(false);
  const publicBase = process.env.REACT_APP_PUBLIC_APP_URL || (typeof window !== "undefined" ? window.location.origin : "http://localhost");
  const enlace = new URL(`/proyectos/${encodeURIComponent(project.id)}`, publicBase).toString();
  const texto = `Conocé el proyecto «${project.titulo}» en Código a Voluntad`;
  const enviar = (red) => {
    const params = new URLSearchParams({ url: enlace });
    if (red === "facebook") return `https://www.facebook.com/sharer/sharer.php?${params}`;
    if (red === "linkedin") return `https://www.linkedin.com/sharing/share-offsite/?${params}`;
    return `https://twitter.com/intent/tweet?${new URLSearchParams({ text: texto, url: enlace })}`;
  };
  async function copiar() {
    try { await navigator.clipboard.writeText(enlace); setCopiado(true); } catch { setCopiado(false); }
  }
  return (
    <section className="panel" aria-label="Compartir proyecto">
      <h2>Difundí este proyecto</h2>
      <div className="actions">
        <a className="button small secondary" href={enviar("linkedin")} target="_blank" rel="noopener noreferrer">Compartir en LinkedIn ↗</a>
        <a className="button small secondary" href={enviar("facebook")} target="_blank" rel="noopener noreferrer">Facebook ↗</a>
        <a className="button small secondary" href={enviar("x")} target="_blank" rel="noopener noreferrer">X ↗</a>
        <button className="button small secondary" type="button" onClick={copiar}>{copiado ? "Enlace copiado" : "Copiar enlace"}</button>
      </div>
      <p className="muted">Al compartir desde esta computadora, otros usuarios necesitan poder acceder a la dirección pública de la aplicación.</p>
    </section>
  );
}
ShareProject.propTypes = { project: PropTypes.shape({ id: PropTypes.string.isRequired, titulo: PropTypes.string.isRequired }).isRequired };
