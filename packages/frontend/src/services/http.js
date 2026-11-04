import axios from "axios";

const API_URL = (
  process.env.REACT_APP_API_URL?.trim() || "http://localhost:8000/api"
).replace(/\/+$/, "");

const client = axios.create({
  baseURL: API_URL,
  headers: { Accept: "application/json" },
  responseType: "json",
  transitional: { silentJSONParsing: false },
});

export async function request(path, { body, headers, ...options } = {}) {
  let response;
  try {
    response = await client.request({
      ...options,
      url: path.replace(/^\/+/, ""),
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
        `No pudimos completar la operación (HTTP ${response.status}).`,
    );
    error.status = response.status;
    error.errores = data?.errores || [];
    throw error;
  }

  return data === "" ? null : data;
}
