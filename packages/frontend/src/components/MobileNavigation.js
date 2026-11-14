import React, { useEffect, useRef } from "react";
import PropTypes from "prop-types";

export default function MobileNavigation({ children, onClose, triggerRef, contentRef }) {
  const dialogRef = useRef(null);
  const closeButton = useRef(null);
  const pressedOutside = useRef(false);
  const navigating = useRef(false);
  const closing = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    const content = contentRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    closeButton.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = overflow;
      const target = navigating.current || !trigger?.isConnected ? content : trigger;
      if (target?.isConnected) target.focus();
    };
  }, [triggerRef, contentRef]);

  function close() {
    if (closing.current) return;
    closing.current = true;
    onClose();
  }

  function isOutside(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  }

  return (
    <dialog id="mobile-navigation" ref={dialogRef} className="mobile-navigation"
      aria-labelledby="mobile-navigation-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClose={() => { if (!dialogRef.current?.open) close(); }}
      onPointerDown={event => { pressedOutside.current = event.target === event.currentTarget && isOutside(event); }}
      onClick={event => {
        const link = event.target.closest("a");
        if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
          navigating.current = true;
          close();
        } else if (event.target === event.currentTarget && pressedOutside.current && isOutside(event)) close();
        pressedOutside.current = false;
      }}>
      <div className="mobile-navigation-heading">
        <h2 id="mobile-navigation-title">Menú de navegación</h2>
        <button ref={closeButton} className="mobile-menu-button" type="button" aria-label="Cerrar menú" onClick={close}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <aside className="sidebar">{children}</aside>
    </dialog>
  );
}

MobileNavigation.propTypes = {
  children: PropTypes.node.isRequired,
  onClose: PropTypes.func.isRequired,
  triggerRef: PropTypes.object.isRequired,
  contentRef: PropTypes.object.isRequired,
};
