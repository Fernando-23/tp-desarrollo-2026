import { colectivos, personas } from "./mockData";
import { colaboradoresService, colectivosService } from "./api";

// Cambiá solo este valor y recargá: "colectivo" o "colaboradora".
export const TIPO_CUENTA_MOCK = "colectivo";

const perfil = TIPO_CUENTA_MOCK === "colectivo" ? colectivos[0] : personas[0];

// Identidad inicial de la única cuenta que devuelve el ingreso mockeado.
export const cuentaMock = {
  id: perfil.id,
  tipo: TIPO_CUENTA_MOCK,
  nombre: perfil.nombreFantasia || perfil.nombre,
};

export const authService = {
  ingresar: async () => {
    const cuenta =
      TIPO_CUENTA_MOCK === "colectivo"
        ? await colectivosService.obtener(cuentaMock.id)
        : await colaboradoresService.obtener(cuentaMock.id);
    return {
      id: cuenta.id,
      tipo: TIPO_CUENTA_MOCK,
      nombre: cuenta.nombreFantasia || cuenta.nombre || cuentaMock.nombre,
    };
  },
};
