import { request } from "./http";

const base = personaId => `/colaboradores/${encodeURIComponent(personaId)}/medios-de-contacto`;

function validarContactos(contactos) {
  if (!Array.isArray(contactos) || !contactos.every(c => c && typeof c.id === "string" && typeof c.tipo === "string" && typeof c.valor === "string")) throw new Error("El servidor no devolvió medios de contacto válidos.");
  return contactos;
}

export const contactosService = {
  listar: async (personaId, signal) => validarContactos(await request(base(personaId), { signal })),
  // Sin contactId crea (POST); con contactId edita (PATCH).
  guardar: (personaId, body, contactId) => request(contactId ? `${base(personaId)}/${encodeURIComponent(contactId)}` : base(personaId), { method: contactId ? "PATCH" : "POST", body }),
  eliminar: (personaId, contactId) =>
    request(`${base(personaId)}/${encodeURIComponent(contactId)}`, {
      method: "DELETE",
    }),
};
