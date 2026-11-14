import axios from "axios";
import { colaboradoresService } from "./colaboradores";
import { PLATAFORMAS } from "../utils/social";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: () => false,
}));

const persona = {
  id: "persona-real", nombreFantasia: null, nombre: "Ada", apellido: "Lovelace",
  presentacion: null, pronombres: [], aceptaMensajeriaInterna: false,
  habilidades: [{ codigo: "react", titulo: "React" }],
  cuentas: [{ tipo: "GITHUB", nombreUsuario: "ada" }],
};

beforeEach(() => jest.clearAllMocks());

test.each(PLATAFORMAS)("valida el alta de cuentas %s confirmadas por el backend", async tipo => {
  const cuenta = { tipo, nombreUsuario: "cuenta-demo" };
  const respuesta = { ...persona, cuentas: [...persona.cuentas, cuenta] };
  axios.request.mockResolvedValue({ status: 200, data: respuesta });
  await expect(colaboradoresService.cuentas(persona.id, cuenta)).resolves.toEqual(respuesta);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test.each(PLATAFORMAS)("valida la eliminación de cuentas %s confirmada por el backend", async tipo => {
  const cuenta = { tipo, nombreUsuario: "cuenta-demo" };
  const respuesta = { ...persona, cuentas: [...persona.cuentas] };
  axios.request.mockResolvedValue({ status: 200, data: respuesta });
  await expect(colaboradoresService.quitarCuenta(persona.id, cuenta)).resolves.toEqual(respuesta);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("rechaza plataformas no admitidas en la respuesta del backend", async () => {
  axios.request.mockResolvedValue({ status: 200, data: { ...persona, cuentas: [{ tipo: "SITIO_NO_PERMITIDO", nombreUsuario: "demo" }] } });
  await expect(colaboradoresService.actualizar(persona.id, { presentacion: "Nueva" })).rejects.toThrow(/perfil de persona válido/);
});
