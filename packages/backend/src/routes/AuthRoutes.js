import express from "express";
import { AuthController } from "../controllers/AuthController.js";

export const crearAuthRoutes = (authService, configuracionAuth, autenticar) => {
    const router = express.Router();
    const controller = new AuthController(authService, configuracionAuth);

    router.post("/registro", controller.registrar);
    router.post("/login", controller.iniciarSesion);
    router.post("/logout", controller.cerrarSesion);
    router.get("/sesion", autenticar, controller.obtenerSesion);

    return router;
};
