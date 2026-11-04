import { request } from "./http";

export const proyectosService = {
  listar: async (signal) => {
    const proyectos = await request("/proyectos", { signal });
    if (!Array.isArray(proyectos))
      throw new Error(
        "El servidor no devolvió un listado de proyectos válido.",
      );
    return proyectos;
  },
};
