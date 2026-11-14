import { request } from "./http";
import { PLATAFORMAS } from "../utils/social";

function esPersona(persona) {
  return persona && typeof persona.id === "string" && Array.isArray(persona.habilidades) && persona.habilidades.every(h => h && typeof h.codigo === "string" && typeof h.titulo === "string") && typeof persona.aceptaMensajeriaInterna === "boolean";
}

export function validarPersonas(personas) {
  if (!Array.isArray(personas) || !personas.every(esPersona)) throw new Error("El servidor no devolvió un listado de personas válido.");
  return personas;
}

function validarPersona(persona, id) {
  if (!esPersona(persona) || persona.id !== id)
    throw new Error("El servidor no devolvió un perfil de persona válido.");
  return persona;
}

function validarPersonaActualizada(persona, id) {
  validarPersona(persona, id);
  if (!["nombreFantasia", "nombre", "apellido", "presentacion"].every(campo => persona[campo] === null || typeof persona[campo] === "string") ||
    !Array.isArray(persona.pronombres) || !persona.pronombres.every(p => typeof p === "string") ||
    !Array.isArray(persona.cuentas) || !persona.cuentas.every(c => c && PLATAFORMAS.includes(c.tipo) && typeof c.nombreUsuario === "string" && c.nombreUsuario.length > 0))
    throw new Error("El servidor no devolvió un perfil de persona válido.");
  return persona;
}

// /colaboradores/:id/... con cada segmento codificado.
const ruta = (...segmentos) =>
  `/colaboradores/${segmentos.map(encodeURIComponent).join("/")}`;

// Las escrituras solo las permite el backend a la propia persona (cookie de sesión).
export const colaboradoresService = {
  listar: async (signal) =>
    validarPersonas(await request("/colaboradores", { signal })),
  buscar: async ({ texto = "", habilidad = "" } = {}, signal) => {
    const params = new URLSearchParams();
    if (texto.trim()) params.set("q", texto.trim());
    if (habilidad) params.set("h", habilidad);
    const qs = params.toString();
    return validarPersonas(await request(`/colaboradores/buscador${qs ? `?${qs}` : ""}`, { signal }));
  },
  obtener: async (id, signal) =>
    validarPersona(await request(ruta(id), { signal }), id),
  actualizar: async (id, body) => {
    const persona = validarPersonaActualizada(await request(ruta(id), { method: "PATCH", body }), id);
    if (body.habilidades !== undefined) {
      const expected = [...new Set(body.habilidades.map(codigo => codigo.trim()))];
      const actual = persona.habilidades.map(h => h.codigo);
      if (actual.length !== expected.length || new Set(actual).size !== actual.length || !expected.every(codigo => actual.includes(codigo))) throw new Error("El servidor no confirmó las habilidades guardadas. Volvé a cargar tu perfil antes de reintentar.");
    }
    return persona;
  },
  cuentas: async (id, cuenta) => {
    const persona = validarPersonaActualizada(await request(ruta(id, "cuentas"), { method: "POST", body: cuenta }), id);
    if (!persona.cuentas.some(c => c.tipo === cuenta.tipo && c.nombreUsuario === cuenta.nombreUsuario)) throw new Error("El servidor no confirmó la cuenta agregada.");
    return persona;
  },
  quitarCuenta: async (id, { tipo, nombreUsuario }) => {
    const persona = validarPersonaActualizada(await request(ruta(id, "cuentas", tipo, nombreUsuario), { method: "DELETE" }), id);
    if (persona.cuentas.some(c => c.tipo === tipo && c.nombreUsuario === nombreUsuario)) throw new Error("El servidor no confirmó la cuenta eliminada.");
    return persona;
  },
};
