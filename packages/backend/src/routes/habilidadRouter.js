import express from "express";
import { HabilidadController } from "../controllers/HabilidadController.js";

export const crearHabilidadRoutes = (habilidadService) => {
    const router = express.Router();

    const habilidadController =
        new HabilidadController(habilidadService);

    router.post(
        "/",
        habilidadController.crearHabilidad.bind(habilidadController)
    );

    router.get(
        "/",
        habilidadController.obtenerTodas.bind(habilidadController)
    );

    router.get(
        "/:codigo",
        habilidadController.obtenerPorCodigo.bind(habilidadController)
    );

    return router;
};