import { request } from "./http";

function esPersona(persona) {
  return (
    persona &&
    typeof persona.id === "string" &&
    Array.isArray(persona.habilidades) &&
    persona.habilidades.every(
      (h) => h && typeof h.codigo === "string" && typeof h.titulo === "string",
    ) &&
    typeof persona.aceptaMensajeriaInterna === "boolean"
  );
}

export function validarPersonas(personas) {
  if (!Array.isArray(personas) || !personas.every(esPersona))
    throw new Error("El servidor no devolvió un listado de personas válido.");
  return personas;
}

export const colaboradoresService = {
  listar: async (signal) =>
    validarPersonas(await request("/colaboradores", { signal })),
  obtener: async (id, signal) => {
    const persona = await request(`/colaboradores/${encodeURIComponent(id)}`, {
      signal,
    });
    if (!esPersona(persona))
      throw new Error("El servidor no devolvió un perfil de persona válido.");
    return persona;
  },
};
