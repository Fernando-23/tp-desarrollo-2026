import { request } from "./http";

function esPersona(persona) {
  return persona && typeof persona.id === "string" && Array.isArray(persona.habilidades) && persona.habilidades.every(h => h && typeof h.codigo === "string" && typeof h.titulo === "string") && typeof persona.aceptaMensajeriaInterna === "boolean";
}

export function validarPersonas(personas) {
  if (!Array.isArray(personas) || !personas.every(esPersona)) throw new Error("El servidor no devolvió un listado de personas válido.");
  return personas;
}

const base = id => `/colaboradores/${encodeURIComponent(id)}`;

async function obtener(id, signal) {
  const persona = await request(base(id), { signal });
  if (!esPersona(persona)) throw new Error("El servidor no devolvió un perfil de persona válido.");
  return persona;
}

export const colaboradoresService = {
  listar: async signal => validarPersonas(await request("/colaboradores", { signal })),
  buscar: async ({ texto = "", habilidad = "" } = {}, signal) => {
    const params = new URLSearchParams();
    if (texto.trim()) params.set("q", texto.trim());
    if (habilidad) params.set("h", habilidad);
    const qs = params.toString();
    return validarPersonas(await request(`/colaboradores/buscador${qs ? `?${qs}` : ""}`, { signal }));
  },
  obtener,


  crear: async body => {
    const creada = await request("/colaboradores", { method: "POST", body });
    if (esPersona(creada)) return creada;
    if (!creada?.id) throw new Error("El servidor no devolvió el perfil creado.");
    return obtener(creada.id); 
  },

  actualizar: (id, body) => request(base(id), { method: "PATCH", body }),
  cuentas: (id, body) => request(`${base(id)}/cuentas`, { method: "POST", body }),
  quitarCuenta: (id, { tipo, nombreUsuario }) => request(`${base(id)}/cuentas/${encodeURIComponent(tipo)}/${encodeURIComponent(nombreUsuario)}`, { method: "DELETE" }),
};
