import { useCallback, useEffect, useState } from "react";
import { mensajeError } from "../services/api";

// The caller memoizes the loader so requests follow only their real inputs.
export function useResource(loader) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, loading: true, error: "" });
    Promise.resolve()
      .then(() => loader(controller.signal))
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ data, loading: false, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ data: null, loading: false, error: mensajeError(error) });
      });
    return () => controller.abort();
  }, [loader, version]);
  return { ...state, reload };
}

