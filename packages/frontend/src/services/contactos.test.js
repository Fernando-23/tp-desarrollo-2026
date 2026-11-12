import axios from "axios";
import { contactosService } from "./contactos";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: () => false,
}));

const contacto = { id: "contacto-real", tipo: "EMAIL", valor: "ada@mail.com" };
beforeEach(() => jest.clearAllMocks());

test("crear devuelve el contacto confirmado por el servidor y codifica la persona", async () => {
  axios.request.mockResolvedValue({ status: 201, data: contacto });
  const body = { tipo: "EMAIL", valor: "ADA@MAIL.COM" };
  await expect(contactosService.guardar("persona/a", body)).resolves.toEqual(contacto);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: "colaboradores/persona%2Fa/medios-de-contacto", method: "POST", data: body,
  }));
});

test.each([null, {}, { ...contacto, id: "" }, { ...contacto, tipo: "OTRO" }, { ...contacto, valor: undefined }])("no confirma un contacto inválido %p ni repite el alta", async data => {
  axios.request.mockResolvedValue({ status: 201, data });
  await expect(contactosService.guardar("persona", { tipo: "EMAIL", valor: "ada@mail.com" })).rejects.toThrow(/contacto guardado/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("editar conserva el payload parcial y devuelve el contacto confirmado", async () => {
  axios.request.mockResolvedValue({ status: 200, data: contacto });
  await expect(contactosService.guardar("persona", { valor: "ada@mail.com" }, contacto.id)).resolves.toEqual(contacto);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: "colaboradores/persona/medios-de-contacto/contacto-real", method: "PATCH", data: { valor: "ada@mail.com" },
  }));
});

test("editar rechaza el ID de otro contacto y no reintenta", async () => {
  axios.request.mockResolvedValue({ status: 200, data: { ...contacto, id: "otro-contacto" } });
  await expect(contactosService.guardar("persona", { valor: "ada@mail.com" }, contacto.id)).rejects.toThrow(/contacto guardado/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});
