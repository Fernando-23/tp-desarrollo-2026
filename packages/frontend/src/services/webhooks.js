import { request } from "./http";

const base = (colectivoId) =>
  `colectivos/${encodeURIComponent(colectivoId)}/webhooks`;

export const webhooksService = {
  listar: (id) => request(base(id)),
  crear: (id, datos) =>
    request(base(id), { method: "POST", body: datos }),
  actualizar: (id, webhookId, datos) =>
    request(`${base(id)}/${encodeURIComponent(webhookId)}`, {
      method: "PATCH",
      body: datos
    }),
  eliminar: (id, webhookId) =>
    request(`${base(id)}/${encodeURIComponent(webhookId)}`, {
      method: "DELETE"
    }),
  entregas: (id, webhookId) =>
    request(`${base(id)}/${encodeURIComponent(webhookId)}/entregas`)
};
