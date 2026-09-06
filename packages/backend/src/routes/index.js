import express from "express";
import { crearProyectoRoutes } from "./proyectoRoutes.js";
// Resto de archivos Routes 

export const crearRoutes = (services) => {
    const router = express.Router();

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService));
   
    return router;
};