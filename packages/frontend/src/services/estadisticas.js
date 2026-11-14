import { request } from "./http";

export const estadisticasService = {
  globales: (signal) =>
    request("estadisticas/globales", { signal }),

  porColectivo: (colectivoId, signal) =>
    request(`estadisticas/colectivos/${encodeURIComponent(colectivoId)}`, {
      signal,
    }),
};
