import axios from "axios";

const API_URL = (
  process.env.REACT_APP_API_URL?.trim() || "http://localhost:8000/api"
).replace(/\/+$/, "");

const client = axios.create({
  baseURL: API_URL,
  headers: { Accept: "application/json" },
  responseType: "json",
  transitional: { silentJSONParsing: false },
  // La sesión viaja en una cookie httpOnly que el navegador manda solo.
  withCredentials: true,
});

// Lo registra ActorProvider para mandar a /espacio cuando la sesión no es válida.
let unauthorizedHandler = null;
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

// Las rutas de auth resuelven su propio 401 (sin sesión, credenciales inválidas).
const isAuthPath = (url) => /^auth(\/|$)/.test(url);

export async function request(path, { body, headers, ...options } = {}) {
  const url = path.replace(/^\/+/, "");
  let response;
  try {
    response = await client.request({
      ...options,
      url,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...headers,
      },
      ...(body !== undefined && { data: body }),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    if (axios.isCancel(error))
      throw new DOMException(error.message, "AbortError");
    if (!error.response)
      throw new Error(
        "No pudimos conectar con el servidor. Reintentá en unos momentos.",
      );
    response = error.response;
    // Axios también rechaza respuestas exitosas si el JSON es inválido.
    if (response.status >= 200 && response.status < 300)
      throw new Error(
        "El servidor devolvió una respuesta que no pudimos leer.",
      );
  }

  if (response.status === 204) return null;
  const data = response.data;
  if (response.status < 200 || response.status >= 300) {
    const error = new Error(
      data?.message ||
        data?.error ||
        `No pudimos completar la operación (HTTP ${response.status}).`,
    );
    error.status = response.status;
    error.errores = data?.errores || [];
    if (response.status === 401 && !isAuthPath(url)) unauthorizedHandler?.();
    throw error;
  }

  return data === "" ? null : data;
}
