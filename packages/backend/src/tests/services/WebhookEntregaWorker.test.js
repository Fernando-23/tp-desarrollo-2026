import { jest, describe, test, expect } from "@jest/globals";
import { WebhookEntregaWorker } from "../../services/WebhookEntregaWorker.js";

const WEBHOOK_ID = "507f1f77bcf86cd799439011";

function crearEscenario({ intentos = 0, resultado = { exitoso: true, codigoHttp: 200, error: null } } = {}) {
  const entrega = {
    _id: "entrega-1",
    webhookId: WEBHOOK_ID,
    colectivoId: "colectivo-1",
    entregaId: "delivery-1",
    mensaje: { evento: "postulacion.creada" },
    intentos,
    estado: "PENDIENTE"
  };

  const model = {
    findOneAndUpdate: jest.fn(async () => ({ ...entrega })),
    updateOne: jest.fn(async () => ({ modifiedCount: 1 }))
  };

  const service = {
    repository: {
      buscarPorIdParaEnvio: jest.fn(async () => ({
        _id: WEBHOOK_ID,
        url: "https://hooks.example.org/events",
        activo: true
      }))
    },
    enviarWebhook: jest.fn(async () => resultado)
  };

  const worker = new WebhookEntregaWorker(service, { model });
  return { worker, model, service, entrega };
}

describe("WebhookEntregaWorker", () => {
  test("marca EXITOSA una entrega aceptada", async () => {
    const { worker, model, entrega, service } = crearEscenario();

    await worker.procesarEntrega(entrega);

    expect(service.enviarWebhook).toHaveBeenCalledTimes(1);
    expect(model.updateOne).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        $set: expect.objectContaining({
          estado: "EXITOSA",
          intentos: 1
        })
      })
    );
  });

  test("programa reintento a los 30 segundos tras un HTTP 503", async () => {
    const { worker, model, entrega } = crearEscenario({
      resultado: { exitoso: false, codigoHttp: 503, error: "HTTP 503" }
    });

    const inicio = Date.now();
    await worker.procesarEntrega(entrega);

    const cambios = model.updateOne.mock.calls[0][1].$set;

    expect(cambios.estado).toBe("PENDIENTE");
    expect(cambios.intentos).toBe(1);
    expect(cambios.proximoIntento.getTime()).toBeGreaterThanOrEqual(inicio + 30000);
  });

  test("marca FALLIDA después del tercer intento", async () => {
    const { worker, model, entrega } = crearEscenario({
      intentos: 2,
      resultado: { exitoso: false, codigoHttp: 503, error: "HTTP 503" }
    });

    await worker.procesarEntrega(entrega);

    const cambios = model.updateOne.mock.calls[0][1].$set;

    expect(cambios.estado).toBe("FALLIDA");
    expect(cambios.intentos).toBe(3);
    expect(cambios.proximoIntento).toBeNull();
  });

  test("un fallo interno consume un intento y se reprograma", async () => {
    const { worker, model, entrega, service } = crearEscenario();
    service.repository.buscarPorIdParaEnvio.mockRejectedValueOnce(new Error("Mongo temporalmente caído"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      await worker.procesarEntrega(entrega);
      const cambios = model.updateOne.mock.calls[0][1].$set;
      expect(cambios.estado).toBe("PENDIENTE");
      expect(cambios.intentos).toBe(1);
      expect(cambios.proximoIntento).toBeInstanceOf(Date);
    } finally {
      log.mockRestore();
    }
  });

  test("un tercer fallo interno agota los reintentos", async () => {
    const { worker, model, entrega, service } = crearEscenario({ intentos: 2 });
    service.repository.buscarPorIdParaEnvio.mockRejectedValueOnce(new Error("Fallo temporal"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      await worker.procesarEntrega(entrega);
      const cambios = model.updateOne.mock.calls[0][1].$set;
      expect(cambios.estado).toBe("FALLIDA");
      expect(cambios.intentos).toBe(3);
      expect(cambios.proximoIntento).toBeNull();
    } finally {
      log.mockRestore();
    }
  });

  test("reclama una entrega pendiente para procesarla", async () => {
    const { worker, model } = crearEscenario();

    model.findOneAndUpdate
      .mockResolvedValueOnce(null);

    await worker.procesarPendientes();

    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        estado: "PENDIENTE",
        intentos: { $lt: 3 }
      }),
      expect.any(Object),
      expect.any(Object)
    );
  });
});
