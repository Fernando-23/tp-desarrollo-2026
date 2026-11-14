import { jest, describe, test, expect, beforeEach, afterAll } from "@jest/globals";
import { WebhookService } from "../../services/WebhookService.js";
import { WebhookEntregaModel } from "../../models/WebhookEntregaModel.js";

const url = "https://hooks.example.org/events";
const webhookId = "507f1f77bcf86cd799439011";

const crearRepositorio = () => ({
  crear: jest.fn(async datos => ({ _id: webhookId, ...datos })),
  buscarPorColectivo: jest.fn(async () => []),
  buscarPorId: jest.fn(async () => null),
  buscarSuscritos: jest.fn(async () => []),
  actualizar: jest.fn(async () => null),
  eliminar: jest.fn(async () => null)
});

const crearServicio = (repository = crearRepositorio()) => {
  const http = jest.fn(async () => ({ ok: true, status: 200 }));
  const service = new WebhookService(repository, http, {
    allowedHosts: ["hooks.example.org"],
    timeoutMs: 1000
  });

  service.worker.procesarPendientes = jest.fn(async () => {});
  return { service, repository, http };
};

describe("WebhookService con cola", () => {
  // La prueba usa una clave de ejemplo independiente del .env real.
  const claveWebhookPrevia = process.env.WEBHOOK_ENCRYPTION_KEY;
  beforeEach(() => {
    jest.restoreAllMocks();
    process.env.WEBHOOK_ENCRYPTION_KEY = "0123456789abcdef".repeat(4);
  });
  afterAll(() => {
    if (claveWebhookPrevia === undefined) delete process.env.WEBHOOK_ENCRYPTION_KEY;
    else process.env.WEBHOOK_ENCRYPTION_KEY = claveWebhookPrevia;
  });

  test("registra un webhook con secreto cifrado", async () => {
    const { service, repository } = crearServicio();

    const resultado = await service.crear("c1", {
      nombre: "Avisos",
      url,
      eventos: ["postulacion.creada"]
    });

    expect(resultado.secreto).toBeDefined();
    expect(resultado.secretoCifrado).toBeUndefined();

    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        colectivoId: "c1",
        secretoCifrado: expect.any(String)
      })
    );
  });

  test("rechaza destinos HTTP", async () => {
    const { service } = crearServicio();

    await expect(service.crear("c1", {
      nombre: "Avisos",
      url: "http://hooks.example.org/events",
      eventos: ["postulacion.creada"]
    })).rejects.toThrow();
  });

  test("rechaza hosts no autorizados", async () => {
    const { service } = crearServicio();

    await expect(service.crear("c1", {
      nombre: "Avisos",
      url: "https://localhost/events",
      eventos: ["postulacion.creada"]
    })).rejects.toThrow();
  });

  test("rechaza eventos desconocidos", async () => {
    const { service } = crearServicio();

    await expect(service.notificarEvento("c1", "evento.invalido"))
      .rejects.toThrow("Evento de webhook desconocido");
  });

  test("registra entregas pendientes sin enviar HTTP directamente", async () => {
    const { service, repository, http } = crearServicio();

    repository.buscarSuscritos.mockResolvedValue([{
      _id: webhookId,
      url,
      activo: true
    }]);

    const create = jest.spyOn(WebhookEntregaModel, "create")
      .mockImplementation(async datos => ({ ...datos }));

    const resultado = await service.notificarEvento(
      "c1",
      "postulacion.creada",
      { proyectoId: "p1" }
    );

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        colectivoId: "c1",
        webhookId,
        evento: "postulacion.creada",
        estado: "PENDIENTE"
      })
    );

    expect(resultado[0].encolado).toBe(true);
    expect(http).not.toHaveBeenCalled();
  });

  test("un error de consulta no interrumpe el dominio", async () => {
    const { service, repository } = crearServicio();

    repository.buscarSuscritos.mockRejectedValue(
      new Error("MongoDB desconectado")
    );

    const resultado = await service.notificarEvento(
      "c1",
      "postulacion.creada"
    );

    expect(resultado[0].exitoso).toBe(false);
  });

  test("no permite modificar el colectivo propietario", async () => {
    const { service } = crearServicio();

    await expect(service.actualizar(webhookId, "c1", {
      colectivoId: "c2"
    })).rejects.toThrow();
  });
});
