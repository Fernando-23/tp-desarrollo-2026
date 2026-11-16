import React, { useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useActor } from "../hooks/useActor";
import { authService } from "../services/auth";
import { useAction } from "../hooks/useAction";
import { Feedback, Field, Loading, PageHeader } from "../components/UI";
import PasswordField from "../components/PasswordField";
import { ForgotPasswordDialog } from "../components/ForgotPasswordDialog";

export default function WorkspacePage() {
  const { actor, cargando, ingresar } = useActor();
  const location = useLocation();
  const action = useAction();
  const [form, setForm] = useState({ email: "", password: "" });
  const [recovering, setRecovering] = useState(false);
  const forgotButton = useRef(null);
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

  async function sendRecovery(email) {
    await authService.solicitarRecuperacion(email);
    setRecovering(false);
    toast.success(
      "Listo. Si el correo tiene una cuenta asociada, vas a recibir un enlace para restablecer tu contraseña.",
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
        <form className="form-stack login-form" onSubmit={submit}>
          <div className="form-grid">
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={update("email")}
            />
            <PasswordField
              label="Contraseña"
              autoComplete="current-password"
              required
              value={form.password}
              onChange={update("password")}
            />
          </div>
          <Feedback action={action} />
          <div className="login-actions">
            <div className="actions">
              <button className="button" type="submit" disabled={action.pending}>
                {action.pending ? "Ingresando…" : "Ingresar"}
              </button>
              <Link className="button secondary" to="/registro">
                Crear mi perfil
              </Link>
            </div>
            <button
              ref={forgotButton}
              type="button"
              className="text-button forgot-link"
              onClick={() => setRecovering(true)}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        </form>
      </section>
      {recovering && (
        <ForgotPasswordDialog
          initialEmail={form.email.trim()}
          returnFocusTo={forgotButton.current}
          onSubmit={sendRecovery}
          onClose={() => setRecovering(false)}
        />
      )}
    </>
  );
}
