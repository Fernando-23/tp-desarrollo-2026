import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function useConfirm(scope) {
  const [request, setRequest] = useState(null);
  const pending = useRef(null);
  const sequence = useRef(0);
  const session = useMemo(() => ({ scope }), [scope]);
  const activeSession = useRef(null);

  useLayoutEffect(() => {
    activeSession.current = session;
    setRequest(null);
    return () => {
      activeSession.current = null;
      const current = pending.current;
      pending.current = null;
      current?.resolve(false);
    };
  }, [session]);

  const confirm = useCallback(
    config => {
      if (activeSession.current !== session || pending.current) return Promise.resolve(false);
      return new Promise(resolve => {
        const current = { id: ++sequence.current, config, resolve, session, trigger: document.activeElement };
        pending.current = current;
        setRequest(current);
      });
    },
    [session],
  );

  const close = (current, value) => {
    if (activeSession.current !== session || pending.current !== current || current.session !== session) return;
    pending.current = null;
    setRequest(null);
    current.resolve(value);
  };

  const dialog = request && request.session === session ? <ConfirmDialog key={request.id} {...request.config} returnFocusTo={request.trigger} onConfirm={() => close(request, true)} onCancel={() => close(request, false)} /> : null;

  return { confirm, dialog };
}
