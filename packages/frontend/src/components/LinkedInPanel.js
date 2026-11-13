import React, { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { linkedinService } from "../services/linkedin";
import { postulacionesService } from "../services/postulaciones";
import { proyectosService } from "../services/proyectos";
import { useActor } from "../hooks/useActor";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, Notice, Resource } from "./UI";

export default function LinkedInPanel() {
  const { actor } = useActor();
  const [params] = useSearchParams();
  const [proyectoId, setProyectoId] = useState("");
  const action = useAction();
  const conexion = useResource(useCallback(signal => linkedinService.estado(signal), []));
  const postulaciones = useResource(useCallback(signal => conexion.data?.conectado ? postulacionesService.listarPorPersona(actor.id, signal) : [], [actor.id, conexion.data?.conectado]));
  const proyectos = useResource(useCallback(signal => conexion.data?.conectado ? proyectosService.listar(signal) : [], [conexion.data?.conectado]));
  const aceptadas = [...new Map((postulaciones.data || [])
    .filter(p => p.estado === "ACEPTADA" && !p.esAnonima)
    .map(p => [p.proyectoId, p])).values()];
  const mensaje = params.get("linkedin");

  async function desconectar() {
    const result = await action.run(() => linkedinService.desconectar(), "LinkedIn desconectado.");
    if (result?.ok) conexion.reload();
  }
  async function publicar(event) {
    event.preventDefault();
    if (!proyectoId) return;
    await action.run(() => linkedinService.publicar(proyectoId), "¡Publicación creada en LinkedIn!");
  }
  return (
    <section className="panel" aria-label="Logros en LinkedIn">
      <h2>Publicar mis logros en LinkedIn</h2>
      <p>Compartí tu participación aceptada en proyectos y sus avances. La publicación se hace únicamente cuando vos lo indicás.</p>
      {mensaje === "conectado" && <Notice kind="success">Tu cuenta de LinkedIn quedó conectada.</Notice>}
      {mensaje && mensaje !== "conectado" && <Notice kind="error">No se pudo completar la conexión con LinkedIn. Intentá nuevamente.</Notice>}
      <Resource resource={conexion}>
        {conexion.data && !conexion.data.configurado && <Notice>La integración requiere las credenciales de la app de LinkedIn. Consultá las instrucciones de configuración incluidas en el paquete.</Notice>}
        {conexion.data?.configurado && !conexion.data.conectado && <button className="button secondary" type="button" onClick={linkedinService.conectar}>Conectar mi LinkedIn</button>}
        {conexion.data?.conectado && <>
          <p className="muted">LinkedIn conectado. Elegí el proyecto que querés compartir en tu perfil público.</p>
          <Resource resource={postulaciones}>
            <Resource resource={proyectos}>
              {aceptadas.length ? (
                <form className="form-stack" onSubmit={publicar}>
                  <label htmlFor="linkedin-logro-proyecto">Participación aceptada</label>
                  <select id="linkedin-logro-proyecto" required value={proyectoId} onChange={e => setProyectoId(e.target.value)}>
                    <option value="">Elegí un proyecto</option>
                    {aceptadas.map(p => <option key={p.proyectoId} value={p.proyectoId}>{proyectos.data?.find(pr => pr.id === p.proyectoId)?.titulo || `Proyecto ${p.proyectoId.slice(0, 8)}`}</option>)}
                  </select>
                  <div className="actions">
                    <button className="button" disabled={action.pending || !proyectoId}>Publicar en LinkedIn</button>
                    <button className="button secondary" type="button" disabled={action.pending} onClick={desconectar}>Desconectar LinkedIn</button>
                  </div>
                </form>
              ) : <p>Todavía no tenés participaciones aceptadas y públicas. Cuando acepten una de tus postulaciones, vas a poder compartirla.</p>}
            </Resource>
          </Resource>
        </>}
      </Resource>
      <Feedback action={action} />
      <p className="muted">¿Querés gestionar tus postulaciones? <Link to="/postulaciones">Ver mis postulaciones</Link>.</p>
    </section>
  );
}
