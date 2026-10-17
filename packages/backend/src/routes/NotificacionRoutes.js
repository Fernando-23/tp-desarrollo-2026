import express from "express";
import { NotificacionController } from "../controllers/NotificacionController.js";

export const crearNotificacionRoutes = (notificacionService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new NotificacionController(notificacionService);

    router.get("/", controller.listarEnviadas);
    router.post("/", controller.enviar);

    return router;
};

export const crearNotificacionesRecibidasRoutes = (notificacionService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new NotificacionController(notificacionService);

    router.get("/", controller.listarRecibidas);

    return router;
};
