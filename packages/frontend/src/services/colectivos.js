import { request } from "./http";

function validarColectivo(colectivo, id) {
  if (!colectivo || colectivo.id !== id || typeof colectivo.nombre !== "string" || typeof colectivo.descripcion !== "string" || typeof colectivo.tipo?.nombre !== "string" || !["pais", "provincia", "ciudad"].every(campo => colectivo[campo] === null || typeof colectivo[campo] === "string")) throw new Error("El servidor no devolvió los datos del colectivo en un formato válido.");
  return colectivo;
}

export const colectivosService = {
  obtener: async (id, signal) => validarColectivo(await request(`/colectivos/${encodeURIComponent(id)}`, { signal }), id),
  crear: async body => {
    const creado = await request("/colectivos", { method: "POST", body });
    if (!creado?.id) throw new Error("El servidor no devolvió el colectivo creado.");
    try {
      return validarColectivo(creado, creado.id);
    } catch {
      return colectivosService.obtener(creado.id);
    }
  },
  actualizar: async (id, body) =>
    validarColectivo(
      await request(`/colectivos/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "X-Colectivo-Id": id },
        body,
      }),
      id,
    ),
};
