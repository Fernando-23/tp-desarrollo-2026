import { request } from "./http";

export const habilidadesService = {
  listar: async (signal) => {
    const habilidades = await request("/habilidades", { signal });
    if (
      !Array.isArray(habilidades) ||
      !habilidades.every(
        (h) =>
          h && typeof h.codigo === "string" && typeof h.titulo === "string",
      )
    )
      throw new Error(
        "El servidor no devolvió un catálogo de habilidades válido.",
      );
    return habilidades;
  },
};
