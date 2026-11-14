// TODO(INTEGRACION): montar crearWebhookRoutes(...) en app.js o el router central bajo /api/colectivos.
// TODO(INTEGRACION): comprobar firma de autenticar y soloColectivoPropio contra la rama final de auth.
import express from "express";
import { WebhookController } from "../controllers/WebhookController.js";
import { soloColectivoPropio } from "../middlewares/Autenticacion.js";

// Factory independiente: no registra rutas automáticamente en app.js.
// El integrador debe montarla bajo /api/colectivos.
export function crearWebhookRoutes(webhookService, autenticar) {
  const router = express.Router();
  const controller = new WebhookController(webhookService);
  const permisos = soloColectivoPropio(autenticar, "colectivoId");
  router.post("/:colectivoId/webhooks", permisos, controller.crear.bind(controller));
  router.get("/:colectivoId/webhooks", permisos, controller.listar.bind(controller));
  router.get("/:colectivoId/webhooks/:webhookId", permisos, controller.obtener.bind(controller));
  router.patch("/:colectivoId/webhooks/:webhookId", permisos, controller.actualizar.bind(controller));
  router.delete("/:colectivoId/webhooks/:webhookId", permisos, controller.eliminar.bind(controller));
  router.get("/:colectivoId/webhooks/:webhookId/entregas", permisos, controller.entregas.bind(controller));
  // Reintento manual deshabilitado hasta integrarlo con el worker.
  return router;
}
