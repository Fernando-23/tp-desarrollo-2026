import express from "express";
import { ColaboradorController } from "../controllers/ColaboradorController.js";


export const crearColaboradorRoutes = (services) => {
    const router = express.Router();

    const controller = new ColaboradorController(
        services.colaboradorService, services.colaboracionService);

    router.post("/", controller.crear);
    router.get("/:id", controller.obtenerPorId);
    router.get("/", controller.listarTodos);
    router.patch("/:id", controller.actualizar);
    router.patch("/:id/mensajeria-interna", controller.actualizarMensajeriaInterna);

    // Rutas de cuentas de la persona colaboradora
    router.post("/:id/cuentas", controller.agregarCuenta);
    router.delete("/:id/cuentas/:tipo/:nombreUsuario", controller.eliminarCuenta);
    
    return router;
};