const API_URL = (
  process.env.REACT_APP_API_URL?.trim() || "http://localhost:8000/api"
).replace(/\/+$/, "");

export async function request(path, { body, headers, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/${path.replace(/^\/+/, "")}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(
      "No pudimos conectar con el servidor. Reintentá en unos momentos.",
    );
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok)
        throw new Error(
          "El servidor devolvió una respuesta que no pudimos leer.",
        );
    }
  }

  if (!response.ok) {
    const error = new Error(
      data?.message ||
        `No pudimos completar la operación (HTTP ${response.status}).`,
    );
    error.status = response.status;
    error.errores = data?.errores || [];
    throw error;
  }

  return data;
}
