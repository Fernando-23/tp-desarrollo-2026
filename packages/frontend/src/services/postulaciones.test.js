import axios from "axios";
import { postulacionesService } from "./postulaciones";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: () => false,
}));

const personaId = "persona-propia";
const postulacion = {
  id: "postulacion-real",
  personaId,
  proyectoId: "proyecto-real",
  perfilId: "perfil-real",
  estado: "PENDIENTE",
  esAnonima: false,
  fechaPostulacion: "2026-11-04T10:00:00Z",
  fechaRevision: null,
  fechaBaja: null,
  origenBaja: null,
};
const baja = {
  ...postulacion,
  estado: "BAJA",
  fechaRevision: "2026-11-05T10:00:00Z",
  fechaBaja: "2026-11-06T10:00:00Z",
  origenBaja: "PERSONA_COLABORADORA",
};
beforeEach(() => jest.clearAllMocks());

test("la bandeja propia admite todos los estados y el resumen anónimo, y propaga signal", async () => {
  const data = [
    postulacion,
    { ...postulacion, id: "aceptada", estado: "ACEPTADA", esAnonima: true, personaId: null },
    { ...postulacion, id: "rechazada", estado: "RECHAZADA" },
    baja,
  ];
  const signal = new AbortController().signal;
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(postulacionesService.listarPorPersona(personaId, signal)).resolves.toEqual(data);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: `colaboradores/${personaId}/postulaciones`, signal,
  }));
});

test.each([
  ["otra persona", { personaId: "otra-persona" }],
  ["sin proyecto", { proyectoId: undefined }],
  ["sin perfil", { perfilId: "" }],
  ["estado desconocido", { estado: "OTRO" }],
  ["fecha inválida", { fechaPostulacion: "ayer" }],
  ["sin fechas de historial", { fechaBaja: undefined }],
  ["identidad anónima expuesta", { esAnonima: true }],
])("rechaza un listado con %s", async (_description, cambios) => {
  axios.request.mockResolvedValue({ status: 200, data: [{ ...postulacion, ...cambios }] });
  await expect(postulacionesService.listarPorPersona(personaId)).rejects.toThrow(/formato válido/);
});

test("confirma una única baja de proyecto con varios roles, incluido el anónimo", async () => {
  const data = [baja, { ...baja, id: "anonima", perfilId: "otro-perfil", esAnonima: true, personaId: null }];
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(postulacionesService.darDeBajaPersona(personaId, baja.proyectoId)).resolves.toEqual(data);
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: `colaboradores/${personaId}/proyectos/${baja.proyectoId}/participacion`, method: "DELETE",
  }));
  expect(axios.request.mock.calls[0][0].data).toBeUndefined();
});

test.each([
  ["vacía", []],
  ["otro proyecto", [{ ...baja, proyectoId: "otro" }]],
  ["otra persona", [{ ...baja, personaId: "otra" }]],
  ["origen del colectivo", [{ ...baja, origenBaja: "COLECTIVO" }]],
  ["sin cambio de estado", [{ ...baja, estado: "ACEPTADA" }]],
])("no confirma una baja con respuesta %s ni repite DELETE", async (_description, data) => {
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(postulacionesService.darDeBajaPersona(personaId, baja.proyectoId)).rejects.toThrow(/no confirmó la baja/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});
