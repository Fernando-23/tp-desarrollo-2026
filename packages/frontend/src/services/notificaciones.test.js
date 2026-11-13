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
