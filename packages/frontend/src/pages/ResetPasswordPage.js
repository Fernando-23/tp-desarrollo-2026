import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useAction";
import { Loading, Notice, PageHeader } from "../components/UI";
import PasswordField from "../components/PasswordField";

const MINIMO = 8;
const MAXIMO = 72;
const inicio = (actor) =>
  actor.tipo === "colectivo" ? "/mis-proyectos" : "/proyectos";

export default function ResetPasswordPage() {
  const { actor, cargando, restablecerContrasena } = useActor();
  const navigate = useNavigate();
  const { hash, pathname, search } = useLocation();
  const action = useAction();
  // El token llega después de "#" (no viaja al servidor). Se lee una sola vez.
  const [token] = useState(
    () => new URLSearchParams(hash.slice(1)).get("token")?.trim() || "",
  );
  const [form, setForm] = useState({ password: "", confirmacion: "" });
  // Campo con error: se marca con aria-invalid y recibe el foco. El mensaje va en un
  // aviso flotante para no empujar el formulario hacia abajo.
  const [invalido, setInvalido] = useState(null);

  // Se borra de la barra de direcciones para que no quede en el historial. Se espera a
  // conocer la sesión: si había una, el layout vuelve a montar la página y la relee.
  useEffect(() => {
    if (!cargando && hash) navigate(pathname + search, { replace: true });
  }, [cargando, hash, pathname, search, navigate]);

  if (cargando) return <Loading />;
  // Al restablecer queda la sesión iniciada y el layout vuelve a montar la página
  // (ya sin token): se sigue al inicio de la cuenta.
  if (actor && !token) return <Navigate to={inicio(actor)} replace />;

  const update = (field) => (event) =>
    setForm({ ...form, [field]: event.target.value });

  function rechazar(campo, mensaje) {
    setInvalido(campo);
    document.getElementById(campo)?.focus();
    toast.error(mensaje, { id: "restablecer-validacion" });
  }

  async function submit(event) {
    event.preventDefault();
    setInvalido(null);
    if (form.password.length < MINIMO || form.password.length > MAXIMO)
      return rechazar(
        "password-nueva",
        `La contraseña tiene que tener entre ${MINIMO} y ${MAXIMO} caracteres.`,
      );
    if (form.password !== form.confirmacion)
      return rechazar("password-confirmacion", "Las contraseñas no coinciden.");

    let error = null;
    const result = await action.run(async () => {
      try {
        return await restablecerContrasena(token, form.password);
      } catch (failure) {
        error = failure;
        throw failure;
      }
    }, "");
    if (!result?.ok) {
      // El enlace venció o ya se usó: se ofrece pedir otro desde el mismo aviso.
      toast.error(error?.message || "No pudimos guardar la contraseña.", {
        id: "restablecer-error",
        duration: 10000,
        ...(error?.status === 400 && {
          action: {
            label: "Pedir un enlace nuevo",
            onClick: () => navigate("/espacio"),
          },
        }),
      });
      return;
    }
    toast.success("Listo, tu contraseña se actualizó. ¡Hola de nuevo!");
    navigate(inicio(result.data), { replace: true });
  }

  if (!token)
    return (
      <>
        <PageHeader title="Restablecer contraseña" />
        <section className="panel form-stack reset-password-form">
          <Notice kind="error">
            Este enlace no es válido. Abrilo de nuevo desde el email o pedí uno
            nuevo.
          </Notice>
          <div>
            <Link className="button" to="/espacio">
              Pedir un enlace nuevo
            </Link>
          </div>
        </section>
      </>
    );

  return (
    <>
      <PageHeader title="Restablecer contraseña">
        Elegí una contraseña nueva para tu cuenta.
      </PageHeader>
      <section className="panel reset-password-form">
        <form
          className="form-stack"
          aria-label="Restablecer contraseña"
          onSubmit={submit}
        >
          <fieldset
            className="form-stack"
            disabled={action.pending}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <PasswordField
              id="password-nueva"
              label="Contraseña nueva"
              aria-invalid={invalido === "password-nueva" || undefined}
              autoComplete="new-password"
              required
              minLength={MINIMO}
              maxLength={MAXIMO}
              value={form.password}
              onChange={update("password")}
            />
            <PasswordField
              id="password-confirmacion"
              label="Repetí la contraseña"
              aria-invalid={invalido === "password-confirmacion" || undefined}
              autoComplete="new-password"
              required
              value={form.confirmacion}
              onChange={update("confirmacion")}
            />
            <p className="muted">Usá al menos {MINIMO} caracteres.</p>
            <div className="actions">
              <button className="button" type="submit">
                {action.pending ? "Guardando…" : "Guardar contraseña"}
              </button>
            </div>
          </fieldset>
        </form>
      </section>
    </>
  );
}
