import express from "express";
import { MedioDeContactoController } from "../controllers/MedioDeContactoController.js";

export const crearMedioDeContactoRoutes = (medioDeContactoService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new MedioDeContactoController(medioDeContactoService);

    router.get("/", controller.listar);
    router.post("/", controller.crear);
    router.get("/:medioId", controller.obtenerPorId);
    router.patch("/:medioId", controller.actualizar);
    router.delete("/:medioId", controller.eliminar);

    return router;
};
