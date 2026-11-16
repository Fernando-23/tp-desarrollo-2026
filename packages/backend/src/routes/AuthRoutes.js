import express from "express";
import { AuthController } from "../controllers/AuthController.js";

export const crearAuthRoutes = (authService, configuracionAuth, autenticar, recuperacionService = null) => {
    const router = express.Router();
    const controller = new AuthController(authService, configuracionAuth, recuperacionService);

    router.post("/registro", controller.registrar);
    router.post("/login", controller.iniciarSesion);
    router.post("/logout", controller.cerrarSesion);
    router.get("/sesion", autenticar, controller.obtenerSesion);
    if (recuperacionService) {
        router.post("/recuperacion", controller.solicitarRecuperacion);
        router.post("/restablecer", controller.restablecerContrasena);
    }

    return router;
};
