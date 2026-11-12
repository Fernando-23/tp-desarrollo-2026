// TODO(PRUEBAS): agregar pruebas de integracion HTTP y eventos reales cuando se conecten las rutas.
import { jest, describe, test, expect } from "@jest/globals";
import { WebhookService } from "../../services/WebhookService.js";

const repo = () => ({
  crear: jest.fn(async (x) => ({ _id: "id1", ...x })),
  buscarPorColectivo: jest.fn(async () => []),
  buscarPorId: jest.fn(async () => null),
  buscarSuscritos: jest.fn(async () => []),
  actualizar: jest.fn(async () => null),
  eliminar: jest.fn(async () => null),
});
const url = "https://hooks.example.org/events";
const datos = { nombre: "Avisos", url, eventos: ["postulacion.creada"] };
const crearServicio = (repository = repo(), http = jest.fn(async () => ({ ok: true, status: 200 }))) =>
  new WebhookService(repository, http, { allowedHosts: ["hooks.example.org"], timeoutMs: 1000 });

describe("WebhookService genérico", () => {
  test("registra configuración vinculada al colectivo", async () => {
    const repository = repo(); const service = crearServicio(repository);
    await service.crear("colectivo-1", datos);
    expect(repository.crear).toHaveBeenCalledWith(expect.objectContaining({ colectivoId: "colectivo-1", nombre: "Avisos" }));
  });
  test("rechaza hosts no autorizados", async () => {
    await expect(crearServicio().crear("c1", { ...datos, url: "https://localhost/" })).rejects.toThrow("no autorizado");
  });
  test("rechaza HTTP sin cifrar", async () => {
    await expect(crearServicio().crear("c1", { ...datos, url: "http://hooks.example.org/" })).rejects.toThrow();
  });
  test("rechaza eventos desconocidos y repetidos", async () => {
    const service = crearServicio();
    await expect(service.crear("c1", { ...datos, eventos: ["otro"] })).rejects.toThrow();
    await expect(service.crear("c1", { ...datos, eventos: ["postulacion.creada", "postulacion.creada"] })).rejects.toThrow();
  });
  test("envía POST JSON con redirecciones deshabilitadas", async () => {
    const repository = repo(); repository.buscarSuscritos.mockResolvedValue([{ _id: "w1", url }]);
    const http = jest.fn(async () => ({ ok: true, status: 200 }));
    const service = crearServicio(repository, http);
    const resultado = await service.notificarEvento("c1", "postulacion.creada", { proyectoId: "p1" });
    expect(resultado).toEqual([{ webhookId: "w1", exitoso: true, error: null }]);
    expect(http).toHaveBeenCalledTimes(1);
    const [destino, opciones] = http.mock.calls[0];
    expect(destino).toBe(url);
    expect(opciones).toEqual(expect.objectContaining({ method: "POST", redirect: "error" }));
    expect(JSON.parse(opciones.body)).toEqual(expect.objectContaining({ evento: "postulacion.creada", colectivoId: "c1", datos: { proyectoId: "p1" } }));
  });
  test("un error HTTP no impide otros envíos", async () => {
    const repository = repo(); repository.buscarSuscritos.mockResolvedValue([{ _id: "w1", url }, { _id: "w2", url }]);
    const http = jest.fn().mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValueOnce({ ok: true, status: 204 });
    const resultado = await crearServicio(repository, http).notificarEvento("c1", "proyecto.cerrado", {});
    expect(resultado.map((r) => r.exitoso)).toEqual([false, true]);
  });
  test("un fallo de consulta devuelve resultado de error en lugar de interrumpir el dominio", async () => {
    const repository = repo(); repository.buscarSuscritos.mockRejectedValue(new Error("MongoDB desconectado"));
    const resultado = await crearServicio(repository).notificarEvento("c1", "postulacion.creada");
    expect(resultado[0].exitoso).toBe(false);
  });
  test("no permite cambiar el colectivo mediante actualización", async () => {
    await expect(crearServicio().actualizar("w1", "c1", { colectivoId: "c2" })).rejects.toThrow();
  });
});
