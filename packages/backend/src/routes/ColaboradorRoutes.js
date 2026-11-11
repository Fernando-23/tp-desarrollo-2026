import express from "express";
import { ColaboradorController } from "../controllers/ColaboradorController.js";
import { crearMedioDeContactoRoutes } from "./MedioDeContactoRoutes.js";


export const crearColaboradorRoutes = (services) => {
    const router = express.Router({ mergeParams: true });

    const controller = new ColaboradorController(services.colaboradorService);
    router.post("/", controller.crear);
    router.get("/", controller.listarTodos);
    router.get("/buscador", controller.buscarPorInput);
    router.get("/:id", controller.obtenerPorId);
    router.patch("/:id", controller.actualizar);
  

    router.use("/:id/medios-de-contacto", crearMedioDeContactoRoutes(services.medioDeContactoService));

    // Rutas de cuentas de la persona colaboradora
    router.post("/:id/cuentas", controller.agregarCuenta);
    router.delete("/:id/cuentas/:tipo/:nombreUsuario", controller.eliminarCuenta);
    
    return router;
};
