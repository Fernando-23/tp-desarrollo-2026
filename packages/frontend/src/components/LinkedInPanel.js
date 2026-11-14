import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { linkedinService } from "../services/linkedin";
import { postulacionesService } from "../services/postulaciones";
import { proyectosService } from "../services/proyectos";
import { useActor } from "../hooks/useActor";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, Notice, Resource } from "./UI";

export default function LinkedInPanel() {
  const { actor } = useActor();
  const [params, setParams] = useSearchParams();
  // El resultado de OAuth es un aviso de una sola vez, no el estado real de la cuenta.
  const [avisoOAuth, setAvisoOAuth] = useState(() => params.get("linkedin"));
  useEffect(() => {
    if (!params.has("linkedin")) return;
    const siguientes = new URLSearchParams(params);
    siguientes.delete("linkedin");
    setParams(siguientes, { replace: true });
  }, [params, setParams]);
  const esColectivo = actor?.tipo === "colectivo";
  const [proyectoId, setProyectoId] = useState("");
  const action = useAction();
  const conexion = useResource(useCallback(signal => linkedinService.estado(signal), []));
  const postulaciones = useResource(useCallback(signal => !esColectivo && conexion.data?.conectado ? postulacionesService.listarPorPersona(actor.id, signal) : [], [actor.id, esColectivo, conexion.data?.conectado]));
  const proyectos = useResource(useCallback(signal => !esColectivo && conexion.data?.conectado ? proyectosService.listar(signal) : [], [esColectivo, conexion.data?.conectado]));
  const aceptadas = [...new Map((postulaciones.data || [])
    .filter(p => p.estado === "ACEPTADA" && !p.esAnonima)
    .map(p => [p.proyectoId, p])).values()];

  async function desconectar() {
    const result = await action.run(() => linkedinService.desconectar(), "LinkedIn desconectado.");
    if (result?.ok) {
      setAvisoOAuth(null);
      setProyectoId("");
      conexion.reload();
    }
  }
  async function publicar(event) {
    event.preventDefault();
    if (!proyectoId) return;
    await action.run(() => linkedinService.publicar(proyectoId), "¡Publicación creada en LinkedIn!");
  }
  return (
    <section className="panel" aria-label={esColectivo ? "Proyectos en LinkedIn" : "Logros en LinkedIn"}>
      <h2>{esColectivo ? "Publicar proyectos en LinkedIn" : "Publicar mis logros en LinkedIn"}</h2>
      <p>{esColectivo ? "Conectá tu LinkedIn personal para publicar los proyectos de tu colectivo desde su ficha. Solo se publica cuando vos lo indicás." : "Compartí tu participación aceptada en proyectos y sus avances. La publicación se hace únicamente cuando vos lo indicás."}</p>
      {avisoOAuth === "conectado" && conexion.data?.conectado && <Notice kind="success">Tu cuenta de LinkedIn quedó conectada.</Notice>}
      {avisoOAuth && avisoOAuth !== "conectado" && <Notice kind="error">No se pudo completar la conexión con LinkedIn. Intentá nuevamente.</Notice>}
      <Resource resource={conexion}>
        {conexion.data && !conexion.data.configurado && <Notice>La integración requiere las credenciales de la app de LinkedIn. Consultá las instrucciones de configuración incluidas en el paquete.</Notice>}
        {conexion.data?.configurado && !conexion.data.conectado && <button className="button secondary" type="button" onClick={linkedinService.conectar}>Conectar mi LinkedIn</button>}
        {conexion.data?.conectado && esColectivo && <>
          <p className="muted">LinkedIn conectado. Entrá a la ficha de uno de tus proyectos y elegí «Publicar ahora en LinkedIn».</p>
          <div className="actions">
            <Link className="button secondary" to="/mis-proyectos">Ver mis proyectos</Link>
            <button className="button secondary" type="button" disabled={action.pending} onClick={desconectar}>Desconectar LinkedIn</button>
          </div>
        </>}
        {conexion.data?.conectado && !esColectivo && <>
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
                  </div>
                </form>
              ) : <p>Todavía no tenés participaciones aceptadas y públicas. Cuando acepten una de tus postulaciones, vas a poder compartirla.</p>}
            </Resource>
          </Resource>
          <div className="actions"><button className="button secondary" type="button" disabled={action.pending} onClick={desconectar}>Desconectar LinkedIn</button></div>
        </>}
      </Resource>
      <Feedback action={action} />
      {!esColectivo && <p className="muted">¿Querés gestionar tus postulaciones? <Link to="/postulaciones">Ver mis postulaciones</Link>.</p>}
    </section>
  );
}
