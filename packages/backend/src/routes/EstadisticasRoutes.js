import express from "express";
import { EstadisticasController } from "../controllers/EstadisticasController.js";
import { soloColectivoPropio } from "../middlewares/Autenticacion.js";

export const crearEstadisticasRoutes = (service, autenticar) => {
  if (typeof autenticar !== "function") throw new Error("EstadisticasRoutes requiere autenticación");
  const router = express.Router();
  const controller = new EstadisticasController(service);

  // Métricas agregadas de la comunidad, visibles en la página pública de Estadísticas.
  // No expone datos personales ni el detalle de las postulaciones.
  router.get("/globales", controller.obtenerGlobales.bind(controller));

  // Solo el usuario COLECTIVO cuyo actorId coincide con el ID de la ruta.
  router.get("/colectivos/:colectivoId", soloColectivoPropio(autenticar),
    controller.obtenerPorColectivo.bind(controller));

  return router;
};
