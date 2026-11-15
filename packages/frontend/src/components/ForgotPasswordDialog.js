import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Field } from "./UI";

// Pide el email para enviar el enlace de recuperación. Todavía no llama al
// backend: solo avisa con onSent el email informado.
export function ForgotPasswordDialog({ initialEmail = "", returnFocusTo, onSent, onClose }) {
  const ref = useRef(null);
  const [email, setEmail] = useState(initialEmail);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.querySelector("input")?.focus();
    return () => {
      if (dialog?.open) dialog.close();
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  function submit(event) {
    event.preventDefault();
    onSent(email.trim());
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog forgot-dialog"
      aria-labelledby="forgot-title"
      aria-describedby="forgot-message"
      onCancel={(event) => {
        event.preventDefault(); // Esc
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose(); // clic en el fondo
      }}
    >
      <form onSubmit={submit}>
        <div className="forgot-dialog__body">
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
        </div>
        <div className="actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button">
            Enviar recuperación
          </button>
        </div>
      </form>
    </dialog>
  );
}

ForgotPasswordDialog.propTypes = {
  initialEmail: PropTypes.string,
  returnFocusTo: PropTypes.object,
  onSent: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
