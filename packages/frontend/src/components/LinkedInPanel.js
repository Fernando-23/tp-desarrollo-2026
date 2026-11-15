import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { linkedinService } from "../services/linkedin";
import { postulacionesService } from "../services/postulaciones";
import { proyectosService } from "../services/proyectos";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useAction";
import { useResource } from "../hooks/useResource";
import { Feedback, Notice, Resource } from "./UI";

export default function LinkedInPanel() {
  const { actor } = useActor();
  const [params] = useSearchParams();
  return <LinkedInContent key={`${actor?.tipo}:${actor?.id}:${params.get("proyecto") || ""}`} />;
}

function LinkedInContent() {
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
  const proyectoSolicitado = params.get("proyecto") || "";
  const [proyectoId, setProyectoId] = useState(proyectoSolicitado);
  const [comprobando, setComprobando] = useState(false);
  const [conexionNecesaria, setConexionNecesaria] = useState(false);
  const [errorConexion, setErrorConexion] = useState("");
  const activo = useRef(false);
  const bloqueo = useRef(false);
  useEffect(() => {
    activo.current = true;
    return () => { activo.current = false; };
  }, []);
  useEffect(() => {
    setProyectoId(proyectoSolicitado);
    setConexionNecesaria(false);
    setErrorConexion("");
  }, [proyectoSolicitado]);
  const action = useAction();
  const conexion = useResource(useCallback(signal => linkedinService.estado(signal), []));
  const postulaciones = useResource(useCallback(signal => !esColectivo ? postulacionesService.listarPorPersona(actor.id, signal) : [], [actor.id, esColectivo]));
  const proyectos = useResource(useCallback(signal => !esColectivo ? proyectosService.listar(signal) : [], [esColectivo]));
  const aceptadas = [...new Map((postulaciones.data || [])
    .filter(p => p.estado === "ACEPTADA" && !p.esAnonima)
    .map(p => [p.proyectoId, p])).values()];
  const seleccionValida = aceptadas.some(p => p.proyectoId === proyectoId) ? proyectoId : "";
  const ocupado = comprobando || action.pending;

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
    if (!seleccionValida || bloqueo.current || action.pending) return;
    bloqueo.current = true;
    setComprobando(true);
    setConexionNecesaria(false);
    setErrorConexion("");
    try {
      const estado = await linkedinService.estado();
      if (!activo.current) return;
      if (!estado.configurado || !estado.conectado) {
        setConexionNecesaria(true);
        conexion.reload();
        return;
      }
      await action.run(() => linkedinService.publicar(seleccionValida), "¡Publicación creada en LinkedIn!");
    } catch {
      if (activo.current) setErrorConexion("No pudimos comprobar la conexión con LinkedIn. Reintentá.");
    } finally {
      bloqueo.current = false;
      if (activo.current) setComprobando(false);
    }
  }
  return (
    <section className="panel" aria-label={esColectivo ? "Proyectos en LinkedIn" : "Logros en LinkedIn"}>
      <h2>{esColectivo ? "Publicar proyectos en LinkedIn" : "Publicar mis logros en LinkedIn"}</h2>
      <p>{esColectivo ? "Conectá tu LinkedIn personal para publicar los proyectos de tu colectivo desde su ficha. Solo se publica cuando vos lo indicás." : "Compartí tu participación aceptada en proyectos y sus avances. La publicación se hace únicamente cuando vos lo indicás."}</p>
      {avisoOAuth === "conectado" && conexion.data?.conectado && <Notice kind="success">Tu cuenta de LinkedIn quedó conectada.</Notice>}
      {avisoOAuth && avisoOAuth !== "conectado" && <Notice kind="error">No se pudo completar la conexión con LinkedIn. Intentá nuevamente.</Notice>}
      <Resource resource={conexion}>
        {conexion.data && !conexion.data.configurado && <Notice>La publicación en LinkedIn no está disponible por el momento.</Notice>}
        {conexion.data?.configurado && !conexion.data.conectado && <button className="button secondary" type="button" onClick={linkedinService.conectar}>Conectar mi LinkedIn</button>}
        {esColectivo && <>
          <p className="muted">Entrá a la ficha de uno de tus proyectos y elegí «Compartir proyecto» para preparar tu publicación.</p>
          <div className="actions">
            <Link className="button secondary" to="/mis-proyectos">Ver mis proyectos</Link>
            {conexion.data?.conectado && <button className="button secondary" type="button" disabled={ocupado} onClick={desconectar}>Desconectar LinkedIn</button>}
          </div>
        </>}
      </Resource>
        {!esColectivo && <>
          <p className="muted">Elegí el proyecto que querés compartir en tu perfil público.</p>
          <Resource resource={postulaciones}>
            <Resource resource={proyectos}>
              {aceptadas.length ? (
                <form className="form-stack" onSubmit={publicar}>
                  <label htmlFor="linkedin-logro-proyecto">Participación aceptada</label>
                  <select id="linkedin-logro-proyecto" required value={seleccionValida} disabled={ocupado} onChange={e => {
                    setProyectoId(e.target.value);
                    setConexionNecesaria(false);
                    setErrorConexion("");
                  }}>
                    <option value="">Elegí un proyecto</option>
                    {aceptadas.map(p => <option key={p.proyectoId} value={p.proyectoId}>{proyectos.data?.find(pr => pr.id === p.proyectoId)?.titulo || `Proyecto ${p.proyectoId.slice(0, 8)}`}</option>)}
                  </select>
                  <div className="actions">
                    <button className="button" disabled={ocupado || !seleccionValida}>{ocupado ? "Publicando…" : "Publicar en LinkedIn"}</button>
                  </div>
                </form>
              ) : <p>Todavía no tenés participaciones aceptadas y públicas. Cuando acepten una de tus postulaciones, vas a poder compartirla.</p>}
            </Resource>
          </Resource>
          {conexion.data?.conectado && <div className="actions"><button className="button secondary" type="button" disabled={ocupado} onClick={desconectar}>Desconectar LinkedIn</button></div>}
        </>}
      {conexionNecesaria && <p role="status">Para publicar, primero <Link to="/linkedin">conectá tu cuenta de LinkedIn</Link>.</p>}
      {errorConexion && <p role="alert">{errorConexion}</p>}
      <Feedback action={action} />
      {!esColectivo && <p className="muted">¿Querés gestionar tus postulaciones? <Link to="/postulaciones">Ver mis postulaciones</Link>.</p>}
    </section>
  );
}
