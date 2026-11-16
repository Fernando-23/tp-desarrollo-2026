import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Field, Notice } from "./UI";
import { useAction } from "../hooks/useAction";

// Pide el email para enviar el enlace de recuperación. onSubmit(email) hace el pedido;
// si falla, el error se muestra acá y el diálogo queda abierto.
export function ForgotPasswordDialog({ initialEmail = "", returnFocusTo, onSubmit, onClose }) {
  const ref = useRef(null);
  const [email, setEmail] = useState(initialEmail);
  const action = useAction();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.querySelector("input")?.focus();
    return () => {
      if (dialog?.open) dialog.close();
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  const close = () => {
    if (!action.pending) onClose();
  };

  function submit(event) {
    event.preventDefault();
    action.run(() => onSubmit(email.trim()), "");
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog forgot-dialog"
      aria-labelledby="forgot-title"
      aria-describedby="forgot-message"
      onCancel={(event) => {
        event.preventDefault(); // Esc
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close(); // clic en el fondo
      }}
    >
      <form onSubmit={submit}>
        <fieldset disabled={action.pending} className="forgot-dialog__body">
          <h2 id="forgot-title">Restablecer contraseña</h2>
          <p id="forgot-message" className="muted">
            Si tu correo tiene una cuenta asociada, te vamos a enviar un enlace
            para restablecer tu contraseña.
          </p>
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {action.error && <Notice kind="error">{action.error}</Notice>}
        </fieldset>
        <div className="actions">
          <button
            type="button"
            className="button secondary"
            onClick={close}
            disabled={action.pending}
          >
            Cancelar
          </button>
          <button type="submit" className="button" disabled={action.pending}>
            {action.pending ? "Enviando…" : "Enviar recuperación"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

ForgotPasswordDialog.propTypes = {
  initialEmail: PropTypes.string,
  returnFocusTo: PropTypes.object,
  onSubmit: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
