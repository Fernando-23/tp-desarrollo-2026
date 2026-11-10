jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

let axios;
const originalApiUrl = process.env.REACT_APP_API_URL;

const response = (data, status = 200) => ({
  status,
  data,
});

beforeEach(() => {
  jest.resetModules();
  delete process.env.REACT_APP_API_URL;
  axios = require("axios");
  axios.request.mockReset();
});

afterEach(() => {
  if (originalApiUrl === undefined) delete process.env.REACT_APP_API_URL;
  else process.env.REACT_APP_API_URL = originalApiUrl;
});

test("usa la base predeterminada, recibe JSON y propaga la señal de cancelación", async () => {
  const { request } = require("./http");
  const signal = new AbortController().signal;
  const proyectos = [{ id: "proyecto-real", colectivoId: "colectivo-real" }];
  axios.request.mockResolvedValue(response(proyectos));

  await expect(request("/proyectos", { signal })).resolves.toEqual(proyectos);
  expect(axios.request).toHaveBeenCalledWith({
    url: "proyectos",
    signal,
    headers: {},
  });
  expect(axios.create).toHaveBeenCalledWith({
    baseURL: "http://localhost:8000/api",
    headers: { Accept: "application/json" },
    responseType: "json",
    transitional: { silentJSONParsing: false },
    withCredentials: true,
  });
});

test("respeta la URL pública configurada y normaliza las barras", async () => {
  process.env.REACT_APP_API_URL = " http://localhost:9000/api/// ";
  const { request } = require("./http");
  axios.request.mockResolvedValue(response([]));

  await request("proyectos");
  expect(axios.create).toHaveBeenCalledWith(
    expect.objectContaining({ baseURL: "http://localhost:9000/api" }),
  );
  expect(axios.request.mock.calls[0][0].url).toBe("proyectos");
});

test("prepara JSON y permite configurar headers para futuras escrituras", async () => {
  const { request } = require("./http");
  axios.request.mockResolvedValue(response({ id: "creado" }, 201));

  await request("/proyectos", {
    method: "POST",
    body: { titulo: "Proyecto" },
    headers: { "X-Request-ID": "prueba" },
  });
  expect(axios.request).toHaveBeenCalledWith({
    url: "proyectos",
    method: "POST",
    data: { titulo: "Proyecto" },
    headers: {
      "Content-Type": "application/json",
      "X-Request-ID": "prueba",
    },
  });
});

test("conserva el estado y los errores por campo del backend", async () => {
  const { request } = require("./http");
  const errores = [{ campo: "titulo", mensaje: "Es obligatorio" }];
  axios.request.mockRejectedValue({
    response: response({ message: "Datos inválidos", errores }, 400),
  });

  await expect(request("/proyectos")).rejects.toMatchObject({
    message: "Datos inválidos",
    status: 400,
    errores,
  });
});

test("maneja errores HTTP sin JSON sin mostrar HTML del servidor", async () => {
  const { request } = require("./http");
  axios.request.mockRejectedValue({
    response: response("<html>Bad gateway</html>", 502),
  });

  await expect(request("/proyectos")).rejects.toMatchObject({
    message: "No pudimos completar la operación (HTTP 502).",
    status: 502,
  });
});

test("rechaza una respuesta exitosa que no contiene JSON válido", async () => {
  const { request } = require("./http");
  axios.request.mockRejectedValue({
    code: "ERR_BAD_RESPONSE",
    response: response("<html>frontend</html>"),
  });

  await expect(request("/proyectos")).rejects.toThrow(
    "El servidor devolvió una respuesta que no pudimos leer.",
  );
});

test("no intenta leer JSON de una respuesta 204", async () => {
  const { request } = require("./http");
  const empty = { status: 204, data: "" };
  axios.request.mockResolvedValue(empty);

  await expect(
    request("/proyectos/ejemplo", { method: "DELETE" }),
  ).resolves.toBeNull();
});

test("traduce fallos de red sin reintentar automáticamente", async () => {
  const { request } = require("./http");
  axios.request.mockRejectedValue(new Error("Network Error"));

  await expect(request("/proyectos")).rejects.toThrow(
    "No pudimos conectar con el servidor.",
  );
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("conserva AbortError para que la cancelación no se convierta en un fallo de red", async () => {
  const { request } = require("./http");
  const aborted = new DOMException("Cancelada", "AbortError");
  axios.request.mockRejectedValue(aborted);

  await expect(request("/proyectos")).rejects.toBe(aborted);
});

test("normaliza la cancelación de Axios como AbortError", async () => {
  const { request } = require("./http");
  axios.request.mockRejectedValue({
    code: "ERR_CANCELED",
    message: "canceled",
  });

  await expect(request("/proyectos")).rejects.toMatchObject({
    name: "AbortError",
  });
});

test("avisa un 401 para pedir ingresar y propaga el error", async () => {
  const { request, onUnauthorized } = require("./http");
  const handler = jest.fn();
  onUnauthorized(handler);
  axios.request.mockRejectedValue({
    response: response({ message: "Necesitás iniciar sesión" }, 401),
  });

  await expect(request("/postulaciones")).rejects.toMatchObject({
    status: 401,
  });
  expect(handler).toHaveBeenCalledTimes(1);
});

test("no redirige por un 401 de las rutas de auth", async () => {
  const { request, onUnauthorized } = require("./http");
  const handler = jest.fn();
  onUnauthorized(handler);
  axios.request.mockRejectedValue({ response: response({}, 401) });

  await expect(request("/auth/sesion")).rejects.toMatchObject({ status: 401 });
  await expect(
    request("/auth/login", { method: "POST", body: {} }),
  ).rejects.toMatchObject({ status: 401 });
  expect(handler).not.toHaveBeenCalled();
});

test("deja de avisar cuando se da de baja el manejador", async () => {
  const { request, onUnauthorized } = require("./http");
  const handler = jest.fn();
  onUnauthorized(handler)();
  axios.request.mockRejectedValue({ response: response({}, 401) });

  await expect(request("/postulaciones")).rejects.toMatchObject({
    status: 401,
  });
  expect(handler).not.toHaveBeenCalled();
});
