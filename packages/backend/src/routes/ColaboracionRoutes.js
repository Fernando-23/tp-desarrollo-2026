import express from "express";
import { ColaboracionController } from "../controllers/ColaboracionController.js";

export const crearColaboracionRoutes = (services) => {
    const router = express.Router();
    const controller = new ColaboracionController(services.colaboracionService);

    // Anotar a un proyecto (puede mapearse como /api/colaboradores/:personaId/colaboraciones o según prefieras)
    router.post("/colaboradores/:personaId/colaboraciones", controller.anotarAProyecto);
    router.get("/colaboradores/:personaId/colaboraciones", controller.obtenerColaboracionesPorPersona);
    
    // Endpoint limpio solicitado (GET /colaboraciones en lugar de /colaboraciones/todas)
    router.get("/colaboraciones", controller.listarTodasLasColaboraciones);

    return router;
};