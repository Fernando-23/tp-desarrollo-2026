import React, { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useResource";
import { Feedback, Field, Loading, PageHeader } from "../components/UI";

export default function WorkspacePage() {
  const { actor, cargando, ingresar } = useActor();
  const location = useLocation();
  const action = useAction();
  const [form, setForm] = useState({ email: "", password: "" });
  if (cargando) return <Loading />;
  // Con sesión (también justo después de ingresar) se vuelve a la página
  // pendiente o al inicio de cada tipo de cuenta.
  if (actor)
    return (
      <Navigate
        to={
          location.state?.returnTo ||
          (actor.tipo === "colectivo" ? "/mis-proyectos" : "/proyectos")
        }
        replace
      />
    );

  const update = (field) => (event) =>
    setForm({ ...form, [field]: event.target.value });

  function submit(event) {
    event.preventDefault();
    action.run(() => ingresar(form.email.trim(), form.password), "");
  }

  return (
    <>
      <PageHeader title="Ingresá a tu espacio">
        Conectá con la comunidad y continuá con tus proyectos.
      </PageHeader>
      <section className="panel">
        <h2>Te damos la bienvenida</h2>
        <p>Ingresá para ver tu perfil, tus mensajes y tus proyectos.</p>
        <form className="form-stack" onSubmit={submit}>
          <div className="form-grid">
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={update("email")}
            />
            <Field
              label="Contraseña"
              type="password"
              autoComplete="current-password"
              required
              value={form.password}
              onChange={update("password")}
            />
          </div>
          <Feedback action={action} />
          <div className="actions">
            <button className="button" type="submit" disabled={action.pending}>
              {action.pending ? "Ingresando…" : "Ingresar"}
            </button>
            <Link className="button secondary" to="/proyectos">
              Seguir explorando
            </Link>
            <Link className="text-button" to="/registro">
              Crear mi perfil
            </Link>
          </div>
        </form>
      </section>
    </>
  );
}
