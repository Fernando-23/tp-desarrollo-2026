import express from "express";
import { ColaboradorController } from "../controllers/ColaboradorController.js";


export const crearColaboradorRoutes = (services) => {
    const router = express.Router();

    const controller = new ColaboradorController(
        services.colaboradorService, services.colaboracionService);

    // Colaborador
    router.post("/", controller.crear);
    router.get("/:id", controller.obtenerPorId);
    router.get("/", controller.listarTodos);

    // Colaboraciones
    router.post("/:personaId/colaboraciones", controller.anotarAProyecto);
    router.get("/:personaId/colaboraciones", controller.obtenerColaboraciones);
    router.get("/colaboraciones/todas", controller.listarTodasLasColaboraciones);

    return router;
};