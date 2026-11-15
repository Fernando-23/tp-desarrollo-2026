import axios from "axios";
import { notificacionesService } from "./notificaciones";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const message = {
  id: "mensaje-real",
  fecha: "2026-11-06T12:00:00Z",
  contenido: "Te invitamos a colaborar.",
  colectivoId: "colectivo-real",
  personaId: "persona-real",
  proyectoId: "proyecto-real",
  perfilId: "perfil-real",
};
const body = {
  contenido: message.contenido,
  personaId: message.personaId,
  proyectoId: message.proyectoId,
  perfilId: message.perfilId,
};
const bandejas = [
  ["listarEnviadas", message.colectivoId, "colectivos/colectivo-real/notificaciones", "colectivoId"],
  ["listarRecibidas", message.personaId, "colaboradores/persona-real/notificaciones", "personaId"],
];

beforeEach(() => axios.request.mockReset());

test.each(bandejas)("%s conserva proyectoId y propaga la cancelación", async (method, actorId, url) => {
  const controller = new AbortController();
  axios.request.mockResolvedValue({ status: 200, data: [message] });

  await expect(notificacionesService[method](actorId, controller.signal)).resolves.toEqual([message]);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({ url, signal: controller.signal }));
});

test.each(bandejas)("%s rechaza mensajes sin proyectoId", async (method, actorId) => {
  const { proyectoId, ...incompleto } = message;
  axios.request.mockResolvedValue({ status: 200, data: [incompleto] });

  await expect(notificacionesService[method](actorId)).rejects.toThrow(/formato válido/);
});

test.each(bandejas)("%s rechaza mensajes de otra bandeja", async (method, actorId, _url, campo) => {
  axios.request.mockResolvedValue({ status: 200, data: [{ ...message, [campo]: "otro-actor" }] });

  await expect(notificacionesService[method](actorId)).rejects.toThrow(/formato válido/);
});

test("enviar confirma el proyecto y el perfil pedidos en una única petición", async () => {
  axios.request.mockResolvedValue({ status: 201, data: message });

  await expect(notificacionesService.enviar(message.colectivoId, body)).resolves.toEqual(message);
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: "colectivos/colectivo-real/notificaciones",
    method: "POST",
    data: body,
  }));
});

test.each(["personaId", "proyectoId", "perfilId"])("enviar rechaza una respuesta con %s distinto sin repetir el POST", async (campo) => {
  axios.request.mockResolvedValue({ status: 201, data: { ...message, [campo]: "otra-referencia" } });

  await expect(notificacionesService.enviar(message.colectivoId, body)).rejects.toThrow(/no confirmó la invitación/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("enviar rechaza una respuesta sin proyectoId", async () => {
  const { proyectoId, ...incompleto } = message;
  axios.request.mockResolvedValue({ status: 201, data: incompleto });

  await expect(notificacionesService.enviar(message.colectivoId, body)).rejects.toThrow(/no confirmó la invitación/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("envía una petición por destinataria sin duplicados y espera la anterior", async () => {
  let finish;
  axios.request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ status: 201, data: { ...message, personaId: "segunda" } });
  const onProgress = jest.fn();
  const personaIds = [message.personaId, "segunda", message.personaId];
  const pending = notificacionesService.enviarAVarias(message.colectivoId, { ...body, personaIds }, { onProgress });
  expect(axios.request).toHaveBeenCalledTimes(1);
  finish({ status: 201, data: message });
  const resultados = await pending;
  expect(resultados.map(r => [r.personaId, r.estado])).toEqual([[message.personaId, "ENVIADA"], ["segunda", "ENVIADA"]]);
  expect(axios.request).toHaveBeenCalledTimes(2);
  expect(axios.request.mock.calls.map(([config]) => config.data)).toEqual([body, { ...body, personaId: "segunda" }]);
  expect(onProgress.mock.calls.map(([value]) => value)).toEqual([{ actual: 1, total: 2 }, { actual: 2, total: 2 }]);
  expect(personaIds).toHaveLength(3);
});

test("distingue rechazos y resultados inciertos y continúa sin repetir los envíos", async () => {
  axios.request.mockResolvedValueOnce({ status: 409, data: { message: "No acepta mensajes" } })
    .mockRejectedValueOnce(new Error("Sin red"))
    .mockResolvedValueOnce({ status: 500, data: { message: "Error después de guardar" } })
    .mockResolvedValueOnce({ status: 201, data: {} })
    .mockResolvedValueOnce({ status: 201, data: { ...message, personaId: "confirmada" } });
  const resultados = await notificacionesService.enviarAVarias(message.colectivoId, {
    ...body, personaIds: ["rechazada", "red", "servidor", "incompleta", "confirmada"],
  });
  expect(resultados.map(r => r.estado)).toEqual(["RECHAZADA", "SIN_CONFIRMAR", "SIN_CONFIRMAR", "SIN_CONFIRMAR", "ENVIADA"]);
  expect(resultados[0].detalle).toBe("No acepta mensajes");
  expect(axios.request).toHaveBeenCalledTimes(5);
});

test.each([401, 403])("detiene las siguientes peticiones si se pierde autorización: %s", async status => {
  axios.request.mockResolvedValue({ status, data: { message: "Sin autorización" } });
  const resultados = await notificacionesService.enviarAVarias(message.colectivoId, { ...body, personaIds: ["primera", "segunda"] });
  expect(resultados.map(r => r.estado)).toEqual(["RECHAZADA", "NO_ENVIADA"]);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("no inicia más peticiones después de abandonar el contexto", async () => {
  let active = true;
  axios.request.mockImplementation(async () => {
    active = false;
    return { status: 201, data: message };
  });
  const resultados = await notificacionesService.enviarAVarias(message.colectivoId, { ...body, personaIds: [message.personaId, "segunda"] }, { isActive: () => active });
  expect(resultados.map(r => r.estado)).toEqual(["ENVIADA", "NO_ENVIADA"]);
  expect(axios.request).toHaveBeenCalledTimes(1);
});
