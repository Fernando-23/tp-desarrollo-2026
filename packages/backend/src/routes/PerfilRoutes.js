import { PerfilController } from "../controllers/PerfilController.js";
import express from "express";

export const crearPerfilRoutes = perfilService => {
  const router = express.Router();

  const perfilConstroller = new PerfilController(perfilService);

  router.get("/", perfilConstroller.obtenerTodos);
  router.post("/", perfilConstroller.crear);
  router.get("/:id", perfilConstroller.obtenerPorId);
  router.patch("/:id", perfilConstroller.actualizar);
  router.delete("/:id", perfilConstroller.eliminar);

  return router;
};
