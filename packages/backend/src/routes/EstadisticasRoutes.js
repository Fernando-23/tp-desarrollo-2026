import express from "express";
import { EstadisticasController } from "../controllers/EstadisticasController.js";
import { requerirRol, soloColectivoPropio } from "../middlewares/Autenticacion.js";

export const crearEstadisticasRoutes = (service, autenticar) => {
  if (typeof autenticar !== "function") throw new Error("EstadisticasRoutes requiere autenticación");
  const router = express.Router();
  const controller = new EstadisticasController(service);

  // TODO(integracion): definir e implementar rol ADMIN y su emisión en JWT/AuthService.
  // Por ahora el rol ADMIN no existe: este endpoint queda cerrado (403) para los roles actuales.
  router.get("/globales", autenticar, requerirRol("ADMIN"),
    controller.obtenerGlobales.bind(controller));

  // Solo el usuario COLECTIVO cuyo actorId coincide con el ID de la ruta.
  router.get("/colectivos/:colectivoId", soloColectivoPropio(autenticar),
    controller.obtenerPorColectivo.bind(controller));

  // TODO(integracion): registrar este router bajo /api/estadisticas en src/routes/index.js
  // (o en app.js, según cómo quede el merge del equipo).
  return router;
};
