import React, { useEffect, useRef } from "react";
import PropTypes from "prop-types";

export function ConfirmDialog({ title, message, warning, confirmLabel = "Confirmar", cancelLabel = "Cancelar", tone = "default", onConfirm, onCancel }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`confirm-dialog${tone === "danger" ? " is-danger" : ""}`}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onCancel={event => {
        event.preventDefault(); // Esc
        onCancel();
      }}
      onClick={event => {
        if (event.target === ref.current) onCancel(); // click en el fondo
      }}
    >
      <div className="confirm-dialog__body">
        <span className="confirm-dialog__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4M12 17h.01" />
          </svg>
        </span>
        <div>
          <h2 id="confirm-title">{title}</h2>
          <p id="confirm-message" className="muted">
            {message}
          </p>
          {warning && (
            <p className={`notice${tone === "danger" ? " error" : ""}`} role="note">
              {warning}
            </p>
          )}
        </div>
      </div>
      <div className="actions">
        <button type="button" className="button secondary" onClick={onCancel} autoFocus>
          {cancelLabel}
        </button>
        <button type="button" className={`button${tone === "danger" ? " destructive" : ""}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

ConfirmDialog.propTypes = {
  title: PropTypes.string.isRequired,
  message: PropTypes.node.isRequired,
  warning: PropTypes.node,
  confirmLabel: PropTypes.string,
  cancelLabel: PropTypes.string,
  tone: PropTypes.oneOf(["default", "danger"]),
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
