import { useState, useRef } from "react"
import { mensajeError } from "../services/api";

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
