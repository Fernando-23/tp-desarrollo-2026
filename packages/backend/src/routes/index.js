import express from "express";
import { crearProyectoRoutes } from "./proyectoRoutes.js";
import { crearColaboradorRoutes } from "./ColaboradorRoutes.js";
import { crearColaboracionRoutes } from "./colaboracionRoutes.js";
import { crearHealthRoutes } from "./HealthRoutes.js";
import { crearColectivoRoutes } from "./ColectivoRouter.js";
import { crearHabilidadRoutes } from "./habilidadRouter.js";

// Resto de archivos Routes 

export const crearRoutes = (services) => {
    const router = express.Router();

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService));
    router.use("/colaboradores", crearColaboradorRoutes(services));
    router.use("/colaboraciones", crearColaboracionRoutes(services));
    router.use("/health", crearHealthRoutes());
    router.use("/colectivos", crearColectivoRoutes(services.colectivoService));
    router.use("/habilidades", crearHabilidadRoutes(services.habilidadService));
    
    return router;
};