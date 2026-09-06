import express from "express";
import { ColaboradorController } from "../controllers/ColaboradorController.js";


export const crearColaboradorRoutes = (services) => {
    const router = express.Router();

    const controller = new ColaboradorController(
        services.colaboradorService, services.colaboracionService);

    router.post("/", controller.crear);
    router.get("/:id", controller.obtenerPorId);
    router.post("/:personaId/colaboraciones", controller.anotarAProyecto);
    router.get("/:personaId/colaboraciones", controller.obtenerColaboraciones);

    return router;
};