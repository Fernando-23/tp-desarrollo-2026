import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useResource";
import { linkedinService } from "../services/linkedin";
import { Feedback } from "./UI";

export const MAX_MENSAJE_LINKEDIN = 3000;

// En desarrollo permitimos probar el enlace local. En producción solo enlaces públicos HTTPS.
function urlPublicaProyecto(project, base) {
  if (!base) return "";
  try {
    const url = new URL(base);
    const host = url.hostname.toLowerCase();
    const esLocal = host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host === "127.0.0.1" || host.startsWith("127.") || host === "0.0.0.0" || host === "[::1]" ||
      host.startsWith("192.168.") || host.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    if (process.env.NODE_ENV === "production" && (url.protocol !== "https:" || esLocal)) return "";
    return new URL(`/proyectos/${encodeURIComponent(project.id)}`, url).toString();
  } catch {
    return "";
  }
}

export const mensajeProyecto = (project, base) => {
  const titulo = String(project.titulo || "Proyecto colaborativo").replace(/\s+/g, " ").trim().slice(0, 140);
  const descripcion = String(project.descripcion || "").replace(/\s+/g, " ").trim().slice(0, 400);
  const enlace = urlPublicaProyecto(project, base);
  return [
    `Te comparto «${titulo}», un proyecto de Código a Voluntad.`,
    descripcion,
    "Conocé esta iniciativa y ayudanos a generar impacto social.",
    enlace,
    "#Voluntariado #CódigoAVoluntad",
  ].filter(Boolean).join("\n\n");
};

export default function ShareProject({ project }) {
  const { actor } = useActor();
  if (actor?.tipo !== "colectivo" || project.colectivoId !== actor.id) return null;
  return <ProjectPublisher key={`${actor.id}:${project.id}`} project={project} />;
}

function ProjectPublisher({ project }) {
  const base = process.env.REACT_APP_PUBLIC_APP_URL || window.location.origin;
  const textoInicial = mensajeProyecto(project, base);
  const enlaceProyecto = urlPublicaProyecto(project, base);
  const [mensaje, setMensaje] = useState(textoInicial);
  const [comprobando, setComprobando] = useState(false);
  const [conexionNecesaria, setConexionNecesaria] = useState(false);
  const [errorConexion, setErrorConexion] = useState("");
  const [abierto, setAbierto] = useState(false);
  const activo = useRef(false);
  const bloqueo = useRef(false);
  const action = useAction();

  useEffect(() => {
    activo.current = true;
    return () => { activo.current = false; };
  }, []);

  async function publicar() {
    const texto = mensaje.trim();
    if (bloqueo.current || !texto || texto.length > MAX_MENSAJE_LINKEDIN) return;
    bloqueo.current = true;
    setComprobando(true);
    setConexionNecesaria(false);
    setErrorConexion("");
    try {
      const estado = await linkedinService.estado();
      if (!activo.current) return;
      if (!estado.configurado || !estado.conectado) {
        setConexionNecesaria(true);
        return;
      }
      await action.run(() => linkedinService.publicarProyecto(project.id, texto), "¡Proyecto publicado en LinkedIn!");
    } catch {
      if (activo.current) setErrorConexion("No pudimos comprobar la conexión con LinkedIn. Reintentá.");
    } finally {
      bloqueo.current = false;
      if (activo.current) setComprobando(false);
    }
  }

  return (
    <div>
      <button className="button secondary" type="button" aria-expanded={abierto} aria-controls={`linkedin-proyecto-${project.id}`} disabled={comprobando || action.pending} onClick={() => setAbierto(!abierto)}>
        {abierto ? "Cerrar publicación" : "Compartir proyecto"}
      </button>
      {abierto && <section id={`linkedin-proyecto-${project.id}`} aria-label="Publicar proyecto en LinkedIn">
      <h2>Publicar en LinkedIn</h2>
      <div className="field">
        <label htmlFor="linkedin-mensaje-proyecto">Mensaje de la publicación</label>
        <textarea
          id="linkedin-mensaje-proyecto"
          rows={7}
          maxLength={MAX_MENSAJE_LINKEDIN}
          value={mensaje}
          onChange={event => setMensaje(event.target.value)}
          disabled={comprobando || action.pending}
          aria-describedby="linkedin-mensaje-ayuda"
        />
        <small id="linkedin-mensaje-ayuda">Podés personalizar el mensaje antes de publicarlo. {mensaje.length}/{MAX_MENSAJE_LINKEDIN} caracteres.</small>
      </div>
      {enlaceProyecto && (
        <p>
          <a href={enlaceProyecto} target="_blank" rel="noopener noreferrer">Ver proyecto</a>
        </p>
      )}
      <div className="actions">
        <button className="button secondary small" type="button" disabled={comprobando || action.pending || mensaje === textoInicial} onClick={() => setMensaje(textoInicial)}>
          Restablecer mensaje
        </button>
        <button className="button small" type="button" disabled={comprobando || action.pending || !mensaje.trim() || mensaje.length > MAX_MENSAJE_LINKEDIN} onClick={publicar}>
          {comprobando || action.pending ? "Publicando…" : "Publicar en LinkedIn"}
        </button>
      </div>
      {conexionNecesaria && <p role="status">Para publicar, primero <Link to="/linkedin">conectá tu cuenta de LinkedIn</Link>.</p>}
      {errorConexion && <p role="alert">{errorConexion}</p>}
      <Feedback action={action} />
      </section>}
    </div>
  );
}

ShareProject.propTypes = {
  project: PropTypes.shape({
    id: PropTypes.string.isRequired,
    titulo: PropTypes.string.isRequired,
    descripcion: PropTypes.string,
    colectivoId: PropTypes.string,
  }).isRequired,
};

ProjectPublisher.propTypes = ShareProject.propTypes;
