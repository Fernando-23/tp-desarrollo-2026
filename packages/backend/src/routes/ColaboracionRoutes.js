import express from "express";
import { ColaboracionController } from "../controllers/ColaboracionController.js";

export const crearColaboracionRoutes = (services) => {
    const router = express.Router();
    const controller = new ColaboracionController(services.colaboracionService);

    router.get("/", controller.listarTodasLasColaboraciones);
    router.get("/:id", controller.obtenerPorId);

    return router;
};
