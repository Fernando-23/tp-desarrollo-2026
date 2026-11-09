import express from "express";
import { HabilidadController } from "../controllers/HabilidadController.js";

export const crearHabilidadRoutes = (habilidadService, autenticar) => {
    const router = express.Router();

    const habilidadController =
        new HabilidadController(habilidadService);

    // Cualquier usuario logueado puede sumar una habilidad al catálogo.
    router.post(
        "/",
        autenticar,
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