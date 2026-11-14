import express from "express";
import { HitoController } from "../controllers/HitoController.js";
import { soloProyectoPropio } from "../middlewares/Autenticacion.js";

export const crearHitoRoutes = (hitoService, proyectoService, autenticar) => {
    const router = express.Router({ mergeParams: true });
    const controller = new HitoController(hitoService);
    router.patch("/", soloProyectoPropio(autenticar, proyectoService, "proyectoId"), controller.actualizar);
    return router;
};
