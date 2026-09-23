import express from "express";
import { HealthController } from "../controllers/HealthController.js";

export const crearHealthRoutes = () => {
    const router = express.Router();
    const controller = new HealthController();
    router.get("/", controller.obtenerEstado);

    return router;
}
