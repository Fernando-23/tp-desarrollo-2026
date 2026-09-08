import express from "express";
import { crearProyectoRoutes } from "./proyectoRoutes.js";
import { crearColaboradorRoutes } from "./ColaboradorRoutes.js";
import { crearHealthRoutes } from "./HealthRoutes.js";
// Resto de archivos Routes 

export const crearRoutes = (services) => {
    const router = express.Router();

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService));
    router.use("/colaboradores", crearColaboradorRoutes(services));
    router.use("/health", crearHealthRoutes());

    return router;
};