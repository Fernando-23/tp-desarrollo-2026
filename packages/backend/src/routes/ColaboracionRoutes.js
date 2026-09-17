import express from "express";
import { ColaboracionController } from "../controllers/ColaboracionController.js";

export const crearColaboracionRoutes = (services) => {
    const router = express.Router();
    const controller = new ColaboracionController(services.colaboracionService);

    router.post("/colaboradores/:personaId/colaboraciones", controller.anotarAProyecto);
    router.get("/colaboradores/:personaId/colaboraciones", controller.obtenerColaboracionesPorPersona);
    router.get("/colaboraciones", controller.listarTodasLasColaboraciones);

    return router;
};