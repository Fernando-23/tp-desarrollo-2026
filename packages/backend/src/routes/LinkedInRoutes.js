import express from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { DomainError } from "../domain/errors/DomainError.js";
import { requerirRol } from "../middlewares/Autenticacion.js";
import { RolUsuario } from "../domain/enums/RolUsuario.js";

const STATE_COOKIE = "linkedin_oauth_state";
function coinciden(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length || !a.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
function opcionesCookie() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/linkedin", maxAge: 10 * 60 * 1000 };
}
function urlFrontend(resultado) {
  const base = new URL(process.env.LINKEDIN_FRONTEND_URL || "http://localhost:3001");
  const url = new URL("/linkedin", base);
  url.searchParams.set("linkedin", resultado);
  return url.toString();
}

export const crearLinkedInRoutes = (service, autenticar) => {
  const router = express.Router();
  router.use(autenticar, requerirRol(RolUsuario.COLABORADORA, RolUsuario.COLECTIVO));

  router.get("/estado", async (req, res) => {
    res.json(await service.estado(req.usuario.actorId));
  });
  router.get("/conectar", (req, res) => {
    const { state, url } = service.iniciar();
    res.cookie(STATE_COOKIE, `${req.usuario.actorId}:${state}`, opcionesCookie());
    res.redirect(302, url);
  });
  router.get("/callback", async (req, res) => {
    const esperado = req.cookies?.[STATE_COOKIE];
    res.clearCookie(STATE_COOKIE, opcionesCookie());
    if (!coinciden(esperado, `${req.usuario.actorId}:${req.query.state}`)) {
      return res.redirect(302, urlFrontend("estado-invalido"));
    }
    if (req.query.error) return res.redirect(302, urlFrontend("cancelado"));
    const validacion = z.string().min(1).max(2048).safeParse(req.query.code);
    if (!validacion.success) return res.redirect(302, urlFrontend("error"));
    try {
      await service.finalizar(req.usuario.actorId, validacion.data);
      return res.redirect(302, urlFrontend("conectado"));
    } catch (error) {
      console.error("No se pudo conectar LinkedIn:", error.message);
      return res.redirect(302, urlFrontend("error"));
    }
  });
  router.delete("/conexion", async (req, res) => {
    await service.desconectar(req.usuario.actorId);
    res.status(204).end();
  });
  router.post("/publicaciones", requerirRol(RolUsuario.COLABORADORA), async (req, res) => {
    const schema = z.object({ proyectoId: z.uuid() }).strict();
    const resultado = schema.safeParse(req.body);
    if (!resultado.success) throw new DomainError("Indicá un identificador de proyecto válido.");
    res.status(201).json(await service.publicarLogro(req.usuario.actorId, resultado.data.proyectoId));
  });
  // Colaboradoras: proyectos públicos. Colectivos: únicamente proyectos propios.
  // En ambos casos se publica desde la cuenta personal de LinkedIn conectada.
  router.post("/proyectos/:proyectoId/publicar", async (req, res) => {
    const resultado = z.uuid().safeParse(req.params.proyectoId);
    if (!resultado.success) throw new DomainError("Indicá un identificador de proyecto válido.");
    const body = z.object({ texto: z.string().trim().min(1).max(3000).optional() }).strict().safeParse(req.body ?? {});
    if (!body.success) throw new DomainError("El mensaje debe tener entre 1 y 3000 caracteres.");
    res.status(201).json(await service.publicarProyecto(req.usuario.actorId, resultado.data, req.usuario.rol, body.data.texto));
  });
  return router;
};
