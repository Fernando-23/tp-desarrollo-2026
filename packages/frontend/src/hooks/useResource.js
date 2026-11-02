import { useCallback, useEffect, useRef, useState } from "react";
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

export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const lock = useRef(false);
  async function run(action, message = "Cambios guardados.") {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const result = await action();
      setSuccess(message);
      return { ok: true, data: result };
    } catch (failure) {
      setError(mensajeError(failure));
      return { ok: false };
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return { pending, error, success, run };
}
