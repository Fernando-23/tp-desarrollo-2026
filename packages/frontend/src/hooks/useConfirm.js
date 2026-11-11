import React, { useCallback, useRef, useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function useConfirm() {
  const [options, setOptions] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(
    config =>
      new Promise(resolve => {
        resolver.current = resolve;
        setOptions(config);
      }),
    [],
  );

  const close = value => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  };

  const dialog = options ? <ConfirmDialog {...options} onConfirm={() => close(true)} onCancel={() => close(false)} /> : null;

  return { confirm, dialog };
}
