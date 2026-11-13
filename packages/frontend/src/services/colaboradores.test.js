import axios from "axios";
import { colaboradoresService } from "./colaboradores";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: () => false,
}));

const persona = {
  id: "persona-real", nombreFantasia: null, nombre: "Ada", apellido: "Lovelace", presentacion: null,
  pronombres: [], aceptaMensajeriaInterna: false, habilidades: [{ codigo: "react", titulo: "React" }],
  cuentas: [{ tipo: "GITHUB", nombreUsuario: "ada" }],
};
const cuenta = persona.cuentas[0];
beforeEach(() => jest.clearAllMocks());

test.each(["obtener", "actualizar", "cuentas", "quitarCuenta"])("%s rechaza un perfil de otra persona sin repetir la petición", async method => {
  axios.request.mockResolvedValue({ status: 200, data: { ...persona, id: "otra-persona" } });
  await expect(colaboradoresService[method](persona.id, method === "obtener" ? undefined : cuenta)).rejects.toThrow(/perfil de persona válido/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test.each([
  { cuentas: undefined }, { cuentas: [{ tipo: "OTRO", nombreUsuario: "ada" }] },
  { pronombres: null }, { nombre: undefined }, { aceptaMensajeriaInterna: undefined },
])("no confirma un PATCH con perfil incompleto: %p", async cambios => {
  axios.request.mockResolvedValue({ status: 200, data: { ...persona, ...cambios } });
  await expect(colaboradoresService.actualizar(persona.id, { presentacion: "Borrador" })).rejects.toThrow(/perfil de persona válido/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("devuelve el perfil confirmado y envía únicamente los campos modificados", async () => {
  const data = { ...persona, presentacion: "Confirmada" };
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(colaboradoresService.actualizar(persona.id, { presentacion: "Confirmada" })).resolves.toEqual(data);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: "colaboradores/persona-real", method: "PATCH", data: { presentacion: "Confirmada" },
  }));
});

test.each([
  [["node.js", "react", "node.js"], [{ codigo: "react", titulo: "React" }, { codigo: "node.js", titulo: "Node.js" }]],
  [[], []],
])("confirma una selección de habilidades %p sin depender del orden", async (habilidades, actual) => {
  const data = { ...persona, habilidades: actual };
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(colaboradoresService.actualizar(persona.id, { habilidades })).resolves.toEqual(data);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({ data: { habilidades } }));
});

test.each([
  [],
  [{ codigo: "react", titulo: "React" }],
  [{ codigo: "node.js", titulo: "Node.js" }, { codigo: "css", titulo: "CSS" }],
  [{ codigo: "node.js", titulo: "Node.js" }, { codigo: "node.js", titulo: "Node.js" }],
].map(actual => [actual]))("rechaza una selección distinta en la respuesta %p sin reintentar", async actual => {
  axios.request.mockResolvedValue({ status: 200, data: { ...persona, habilidades: actual } });
  await expect(colaboradoresService.actualizar(persona.id, { habilidades: ["node.js"] })).rejects.toThrow(/no confirmó las habilidades/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("no confirma el alta de una cuenta ausente de la respuesta", async () => {
  axios.request.mockResolvedValue({ status: 200, data: persona });
  await expect(colaboradoresService.cuentas(persona.id, { tipo: "GITLAB", nombreUsuario: "nueva" })).rejects.toThrow(/no confirmó la cuenta agregada/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("no confirma una cuenta eliminada que sigue presente en la respuesta", async () => {
  axios.request.mockResolvedValue({ status: 200, data: persona });
  await expect(colaboradoresService.quitarCuenta(persona.id, cuenta)).rejects.toThrow(/no confirmó la cuenta eliminada/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});
