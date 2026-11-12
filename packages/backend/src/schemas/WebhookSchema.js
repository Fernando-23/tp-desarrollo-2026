// TODO(INTEGRACION): confirmar convenciones de validacion y limites del TP al unir ramas.
import { z } from "zod";
import { EVENTOS_WEBHOOK } from "../models/WebhookModel.js";

const urlWebhook = z.string().trim().max(2048).url().refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.hash;
  } catch { return false; }
}, "La URL debe ser HTTPS, sin credenciales ni fragmentos");
const eventos = z.array(z.enum(EVENTOS_WEBHOOK)).min(1).refine((v) => new Set(v).size === v.length, "No se permiten eventos repetidos");
export const crearWebhookSchema = z.strictObject({
  nombre: z.string().trim().min(1).max(100),
  url: urlWebhook,
  eventos,
  activo: z.boolean().optional(),
});
export const actualizarWebhookSchema = crearWebhookSchema.partial().refine((v) => Object.keys(v).length > 0, "Debe indicar algún campo");
export const parametrosWebhookSchema = z.object({
  colectivoId: z.string().min(1),
  webhookId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
});
