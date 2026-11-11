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

function validarPersona(persona) {
  if (!esPersona(persona))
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
  obtener: async (id, signal) =>
    validarPersona(await request(ruta(id), { signal })),
  actualizar: async (id, body) =>
    validarPersona(await request(ruta(id), { method: "PATCH", body })),
  cuentas: async (id, cuenta) =>
    validarPersona(
      await request(ruta(id, "cuentas"), { method: "POST", body: cuenta }),
    ),
  quitarCuenta: async (id, { tipo, nombreUsuario }) =>
    validarPersona(
      await request(ruta(id, "cuentas", tipo, nombreUsuario), {
        method: "DELETE",
      }),
    ),
};

// Medios de contacto: privados, solo los ve y edita la propia persona.
export const contactosService = {
  listar: async (id, signal) => {
    const contactos = await request(ruta(id, "medios-de-contacto"), {
      signal,
    });
    if (!Array.isArray(contactos))
      throw new Error("El servidor no devolvió tus medios de contacto.");
    return contactos;
  },
  // Sin contactId agrega uno nuevo; con contactId lo actualiza.
  guardar: (id, body, contactId) =>
    contactId
      ? request(ruta(id, "medios-de-contacto", contactId), {
          method: "PATCH",
          body,
        })
      : request(ruta(id, "medios-de-contacto"), { method: "POST", body }),
  eliminar: (id, contactId) =>
    request(ruta(id, "medios-de-contacto", contactId), { method: "DELETE" }),
};
