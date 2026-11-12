import { request } from "./http";

const base = personaId => `/colaboradores/${encodeURIComponent(personaId)}/medios-de-contacto`;
const esContacto = c => c && typeof c.id === "string" && c.id.length > 0 && ["EMAIL", "SMS", "WHATSAPP"].includes(c.tipo) && typeof c.valor === "string" && c.valor.length > 0;

function validarContactos(contactos) {
  if (!Array.isArray(contactos) || !contactos.every(esContacto)) throw new Error("El servidor no devolvió medios de contacto válidos.");
  return contactos;
}

export const contactosService = {
  listar: async (personaId, signal) => validarContactos(await request(base(personaId), { signal })),
  // Sin contactId crea (POST); con contactId edita (PATCH).
  guardar: async (personaId, body, contactId) => {
    const contacto = await request(contactId ? `${base(personaId)}/${encodeURIComponent(contactId)}` : base(personaId), { method: contactId ? "PATCH" : "POST", body });
    if (!esContacto(contacto) || (contactId && contacto.id !== contactId)) throw new Error("El servidor no devolvió el contacto guardado en un formato válido.");
    return contacto;
  },
  eliminar: (personaId, contactId) =>
    request(`${base(personaId)}/${encodeURIComponent(contactId)}`, {
      method: "DELETE",
    }),
};
