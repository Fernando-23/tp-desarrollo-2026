import express from "express";
import { ColaboradorController } from "../controllers/ColaboradorController.js";
import { crearMedioDeContactoRoutes } from "./MedioDeContactoRoutes.js";
import { soloColaboradoraPropia } from "../middlewares/Autenticacion.js";


export const crearColaboradorRoutes = (services, autenticar) => {
    const router = express.Router({ mergeParams: true });
    const propia = soloColaboradoraPropia(autenticar, "id");

    const controller = new ColaboradorController(services.colaboradorService);
    // No hay alta suelta: la persona se crea junto con su usuario en POST /api/auth/registro.
    // Perfil público (el DTO no incluye medios de contacto).
    router.get("/", controller.listarTodos);
    router.get("/buscador", controller.buscarPorInput);
    router.get("/:id", controller.obtenerPorId);
    router.patch("/:id", propia, controller.actualizar);

    // Los medios de contacto son privados: solo la propia persona los ve y edita.
    router.use("/:id/medios-de-contacto", propia, crearMedioDeContactoRoutes(services.medioDeContactoService));

    // Rutas de cuentas de la persona colaboradora
    router.post("/:id/cuentas", propia, controller.agregarCuenta);
    router.delete("/:id/cuentas/:tipo/:nombreUsuario", propia, controller.eliminarCuenta);

    return router;
};
