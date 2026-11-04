const originalFetch = global.fetch;
const originalApiUrl = process.env.REACT_APP_API_URL;

const response = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: jest.fn().mockResolvedValue(JSON.stringify(data)),
});

beforeEach(() => {
  jest.resetModules();
  delete process.env.REACT_APP_API_URL;
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalApiUrl === undefined) delete process.env.REACT_APP_API_URL;
  else process.env.REACT_APP_API_URL = originalApiUrl;
});

test("usa la base predeterminada, recibe JSON y propaga la señal de cancelación", async () => {
  const { request } = require("./http");
  const signal = new AbortController().signal;
  const proyectos = [{ id: "proyecto-real", colectivoId: "colectivo-real" }];
  global.fetch.mockResolvedValue(response(proyectos));

  await expect(request("/proyectos", { signal })).resolves.toEqual(proyectos);
  expect(global.fetch).toHaveBeenCalledWith(
    "http://localhost:8000/api/proyectos",
    {
      signal,
      headers: { Accept: "application/json" },
    },
  );
});

test("respeta la URL pública configurada y normaliza las barras", async () => {
  process.env.REACT_APP_API_URL = " http://localhost:9000/api/// ";
  const { request } = require("./http");
  global.fetch.mockResolvedValue(response([]));

  await request("proyectos");
  expect(global.fetch.mock.calls[0][0]).toBe(
    "http://localhost:9000/api/proyectos",
  );
});

test("prepara JSON y permite configurar headers para futuras escrituras", async () => {
  const { request } = require("./http");
  global.fetch.mockResolvedValue(response({ id: "creado" }, 201));

  await request("/proyectos", {
    method: "POST",
    body: { titulo: "Proyecto" },
    headers: { "X-Request-ID": "prueba" },
  });
  expect(global.fetch).toHaveBeenCalledWith(expect.any(String), {
    method: "POST",
    body: '{"titulo":"Proyecto"}',
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Request-ID": "prueba",
    },
  });
});

test("conserva el estado y los errores por campo del backend", async () => {
  const { request } = require("./http");
  const errores = [{ campo: "titulo", mensaje: "Es obligatorio" }];
  global.fetch.mockResolvedValue(
    response({ message: "Datos inválidos", errores }, 400),
  );

  await expect(request("/proyectos")).rejects.toMatchObject({
    message: "Datos inválidos",
    status: 400,
    errores,
  });
});

test("maneja errores HTTP sin JSON sin mostrar HTML del servidor", async () => {
  const { request } = require("./http");
  global.fetch.mockResolvedValue({
    ok: false,
    status: 502,
    text: async () => "<html>Bad gateway</html>",
  });

  await expect(request("/proyectos")).rejects.toMatchObject({
    message: "No pudimos completar la operación (HTTP 502).",
    status: 502,
  });
});

test("rechaza una respuesta exitosa que no contiene JSON válido", async () => {
  const { request } = require("./http");
  global.fetch.mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => "<html>frontend</html>",
  });

  await expect(request("/proyectos")).rejects.toThrow(
    "El servidor devolvió una respuesta que no pudimos leer.",
  );
});

test("no intenta leer JSON de una respuesta 204", async () => {
  const { request } = require("./http");
  const empty = { ok: true, status: 204, text: jest.fn() };
  global.fetch.mockResolvedValue(empty);

  await expect(
    request("/proyectos/ejemplo", { method: "DELETE" }),
  ).resolves.toBeNull();
  expect(empty.text).not.toHaveBeenCalled();
});

test("traduce fallos de red sin reintentar automáticamente", async () => {
  const { request } = require("./http");
  global.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

  await expect(request("/proyectos")).rejects.toThrow(
    "No pudimos conectar con el servidor.",
  );
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test("conserva AbortError para que la cancelación no se convierta en un fallo de red", async () => {
  const { request } = require("./http");
  const aborted = new DOMException("Cancelada", "AbortError");
  global.fetch.mockRejectedValue(aborted);

  await expect(request("/proyectos")).rejects.toBe(aborted);
});
