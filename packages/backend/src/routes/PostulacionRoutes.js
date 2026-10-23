import express from "express";
import { PostulacionController } from "../controllers/PostulacionController.js";

export const crearPostulacionRoutes = (postulacionService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new PostulacionController(postulacionService);

    router.get("/", controller.listarPorColectivo);
    router.patch("/:id/aceptacion", controller.aceptar);
    router.patch("/:id/rechazo", controller.rechazar);

    return router;
};

export const crearPostulacionesColaboradorRoutes = (postulacionService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new PostulacionController(postulacionService);

    router.post("/", controller.postular);
    router.get("/", controller.listarAceptadasPorPersona);

    return router;
};
