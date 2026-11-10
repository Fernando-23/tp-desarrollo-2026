import React from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useResource";
import { Feedback, Loading, PageHeader } from "../components/UI";

export default function WorkspacePage() {
  const { actor, cargando, ingresar } = useActor();
  const location = useLocation();
  const navigate = useNavigate();
  const action = useAction();
  if (cargando) return <Loading />;
  if (actor)
    return <Navigate to={location.state?.returnTo || "/mi-perfil"} replace />;

  async function enter() {
    const result = await action.run(ingresar, "");
    if (result?.ok)
      navigate(
        location.state?.returnTo ||
          (result.data.tipo === "colectivo" ? "/mis-proyectos" : "/proyectos"),
        { replace: true },
      );
  }

  return (
    <>
      <PageHeader title="Ingresá a tu espacio">
        Conectá con la comunidad y continuá con tus proyectos.
      </PageHeader>
      <section className="panel">
        <h2>Te damos la bienvenida</h2>
        <p>Ingresá para ver tu perfil, tus mensajes y tus proyectos.</p>
        <Feedback action={action} />
        <div className="actions">
          <button className="button" onClick={enter} disabled={action.pending}>
            {action.pending ? "Ingresando…" : "Ingresar"}
          </button>
          <Link className="button secondary" to="/proyectos">
            Seguir explorando
          </Link>
          <Link className="text-button" to="/registro">
            Crear mi perfil
          </Link>
        </div>
      </section>
    </>
  );
}
