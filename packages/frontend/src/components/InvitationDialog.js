import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { InvitationForm } from "./MessageComposer";
import { personName } from "./UI";
import "./CollaboratorCard.css";

export default function InvitationDialog({ person, people, colectivoId, projectId, profileId, returnFocusTo, onRestoreFocus, onClose, onResults, initialResults, initialContent, warning }) {
  const ref = useRef(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("textarea")?.focus();
    return () => {
      if (dialog.open) dialog.close();
      // Esperar al cierre nativo antes de devolver el foco al listado.
      requestAnimationFrame(() => {
        if (returnFocusTo?.isConnected && !returnFocusTo.disabled) returnFocusTo.focus();
        else onRestoreFocus?.();
      });
    };
  }, [returnFocusTo, onRestoreFocus]);
  return (
    <dialog ref={ref} className="invitation-dialog" aria-label={people?.length > 1 ? `Enviar mensaje a ${people.length} colaboradoras` : `Enviar mensaje a ${personName(people?.[0] || person)}`} onKeyDown={event => {
      if (event.key !== "Tab") return;
      const controls = [...event.currentTarget.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")]
        .filter(control => !control.matches(":disabled") && control.tabIndex >= 0 && control.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (first && event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (last && !event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }} onCancel={event => {
      event.preventDefault();
      if (!pending) onClose();
    }}>
      <InvitationForm person={person} people={people} colectivoId={colectivoId} initialProjectId={projectId} initialProfileId={profileId} onCancel={onClose} onPendingChange={setPending} onResults={onResults} initialResults={initialResults} initialContent={initialContent} warning={warning} />
    </dialog>
  );
}

InvitationDialog.propTypes = {
  person: PropTypes.object,
  people: PropTypes.arrayOf(PropTypes.object),
  colectivoId: PropTypes.string.isRequired,
  projectId: PropTypes.string.isRequired,
  profileId: PropTypes.string.isRequired,
  returnFocusTo: PropTypes.object,
  onRestoreFocus: PropTypes.func,
  onClose: PropTypes.func.isRequired,
  onResults: PropTypes.func,
  initialResults: PropTypes.array,
  initialContent: PropTypes.string,
  warning: PropTypes.bool,
};
