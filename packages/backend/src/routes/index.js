import express from "express";
import { crearProyectoRoutes } from "./proyectoRoutes.js";
import { crearColaboradorRoutes } from "./colaboradorRoutes.js";
// Resto de archivos Routes 

export const crearRoutes = (services) => {
    const router = express.Router();

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService));
    router.use("/colaboradores", crearColaboradorRoutes(services));
   
    return router;
};