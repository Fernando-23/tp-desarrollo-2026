import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from "@jest/globals";
import { createServer, request } from "node:http";
import { randomUUID } from "node:crypto";
import { serialize, deserialize } from "node:v8";
import express from "express";
import cookieParser from "cookie-parser";
import { crearRoutes } from "../../routes/index.js";
import {
  autenticarDePrueba,
  cookieDeColectivo,
  cookieDeColaboradora,
} from "../helpers/auth.js";
import { errorHandler } from "../../middlewares/ErrorHandler.js";
import { ProyectoRepository } from "../../repositories/ProyectoRepository.js";
import { PerfilRepository } from "../../repositories/PerfilRepository.js";
import { ProyectoService } from "../../services/ProyectoService.js";
import { PerfilService } from "../../services/PerfilService.js";
import { NotificacionRepository } from "../../repositories/NotificacionRepository.js";
import { ProyectoModel } from "../../models/ProyectoModel.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Hito } from "../../domain/Hito.js";
import { Perfil } from "../../domain/Perfil.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { Postulacion } from "../../domain/Postulacion.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoColectivo } from "../../domain/TipoColectivo.js";

const copiar = (dato) => deserialize(serialize(dato));
const datos = {
  nombre: "Desarrollo",
  descripcion: "Desarrollo para la comunidad",
  cantidadHoras: 8,
  unidadCompromiso: "HORAS_MENSUALES",
  modalidadesColaboracion: ["GRATUITA"],
  habilidadesRequeridas: ["react"],
  habilidadesOpcionales: [],
  limiteColaboraciones: 3,
};

describe("Gestión de perfiles: HTTP, permisos, historial y persistencia", () => {
  let server,
    documentos,
    model,
    repo,
    proyecto,
    colectivo,
    persona,
    actividad,
    mensajes;
  const consultar = (method, body, cookie, perfilId) =>
    new Promise((resolve, reject) => {
      const contenido = body === undefined ? undefined : JSON.stringify(body);
      const req = request(
        {
          hostname: "127.0.0.1",
          port: server.address().port,
          path: `/api/proyectos/${proyecto.id}/perfiles${perfilId ? `/${perfilId}` : ""}`,
          method,
          headers: {
            ...(cookie ? { Cookie: cookie } : {}),
            ...(contenido
              ? {
                  "Content-Type": "application/json",
                  "Content-Length": Buffer.byteLength(contenido),
                }
              : {}),
          },
        },
        (res) => {
          let texto = "";
          res.on("data", (parte) => {
            texto += parte;
          });
          res.on("end", () =>
            resolve({
              status: res.statusCode,
              body: texto ? JSON.parse(texto) : null,
            }),
          );
          res.on("error", reject);
        },
      );
      req.on("error", reject);
      req.end(contenido);
    });
  const mutar = (method, body, id = proyecto.perfiles[0].id) =>
    consultar(method, body, cookieDeColectivo(colectivo.id), id);

  beforeEach(async () => {
    documentos = new Map();
    actividad = [];
    mensajes = false;
    model = {
      findById: (id) => ({
        lean: async () => copiar(documentos.get(id) ?? null),
      }),
      updateOne: jest.fn(async ({ _id }, { $set }) => {
        const doc = new ProyectoModel({ _id, ...$set });
        await doc.validate();
        documentos.set(_id, copiar(doc.toObject()));
        return { matchedCount: 1 };
      }),
    };
    colectivo = new Colectivo({
      nombre: "Colectivo dueño",
      descripcion: "Prueba",
      tipo: new TipoColectivo({ nombre: "ong" }),
    });
    const react = new Habilidad({
      codigo: "react",
      titulo: "React",
      descripcion: "Interfaces",
    });
    const rust = new Habilidad({
      codigo: "rust",
      titulo: "Rust",
      descripcion: "Sistemas",
    });
    const habilidades = {
      buscarPorCodigo: async (codigo) =>
        [react, rust].find((h) => h.codigo === codigo),
    };
    persona = new PersonaColaboradora({
      nombreFantasia: "Nube",
      habilidades: [react],
    });
    repo = new ProyectoRepository(
      { findById: async () => colectivo },
      habilidades,
      model,
    );
    proyecto = new Proyecto({
      titulo: "Proyecto de prueba",
      descripcion: "Proyecto con perfiles",
      colectivo,
      fechaLimite: new Date(Date.now() + 86400000),
    });
    proyecto.agregarPerfil(
      new Perfil({ ...datos, habilidadesRequeridas: [react], proyecto }),
    );
    proyecto.agregarHito(
      new Hito({
        descripcion: "Avance conservado",
        porcentajeConcrecion: 25,
        proyecto,
      }),
    );
    await repo.save(proyecto);
    model.updateOne.mockClear();
    const postulaciones = {
      cargarEnProyectos: async (proyectos) => {
        for (const p of proyectos)
          for (const perfil of p.perfiles) {
            perfil.postulaciones = actividad
              .filter((a) => a.perfilId === perfil.id)
              .map(
                (a) =>
                  new Postulacion({
                    ...a,
                    perfil,
                    personaColaboradora: persona,
                  }),
              );
          }
      },
    };
    const proyectoService = new ProyectoService(
      repo,
      null,
      habilidades,
      null,
      postulaciones,
    );
    const notificaciones = new NotificacionRepository({
      exists: async ({ proyectoId, perfilId }) =>
        mensajes &&
        proyectoId === proyecto.id &&
        perfilId === proyecto.perfiles[0].id,
    });
    const perfilService = new PerfilService(
      new PerfilRepository(repo),
      proyectoService,
      habilidades,
      notificaciones,
    );
    const app = express();
    app.use(express.json(), cookieParser());
    app.use(
      "/api",
      crearRoutes({ proyectoService, perfilService }, autenticarDePrueba),
    );
    app.use(errorHandler);
    server = createServer(app);
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
  });
  afterEach(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  test("crea, modifica conservando ID, cierra/reabre y elimina un perfil sin actividad", async () => {
    const original = copiar(documentos.get(proyecto.id));
    const creado = await consultar(
      "POST",
      datos,
      cookieDeColectivo(colectivo.id),
    );
    expect(creado.status).toBe(201);
    expect(creado.body.busquedaAbierta).toBe(true);
    const editado = await mutar(
      "PATCH",
      { nombre: "Nuevo nombre", busquedaAbierta: false },
      creado.body.id,
    );
    expect(editado.status).toBe(200);
    expect(editado.body).toMatchObject({
      id: creado.body.id,
      nombre: "Nuevo nombre",
      busquedaAbierta: false,
    });
    expect((await repo.findById(proyecto.id)).perfiles[1].busquedaAbierta).toBe(
      false,
    );
    expect(
      (await mutar("PATCH", { busquedaAbierta: true }, creado.body.id)).body
        .busquedaAbierta,
    ).toBe(true);
    expect((await mutar("DELETE", undefined, creado.body.id)).status).toBe(204);
    const final = documentos.get(proyecto.id);
    expect(final.perfiles).toEqual(original.perfiles);
    expect(final.hitos).toEqual(original.hitos);
    expect(final.fechaAlta).toEqual(original.fechaAlta);
  });
  test.each(["POST", "PATCH", "DELETE"])(
    "%s exige sesión, rol y propiedad",
    async (method) => {
      const body = method === "DELETE" ? undefined : datos;
      const id = method === "POST" ? undefined : proyecto.perfiles[0].id;
      for (const [cookie, status] of [
        [undefined, 401],
        [cookieDeColaboradora(persona.id), 403],
        [cookieDeColectivo(randomUUID()), 403],
      ]) {
        expect((await consultar(method, body, cookie, id)).status).toBe(status);
      }
      expect(model.updateOne).not.toHaveBeenCalled();
    },
  );
  test.each(["PENDIENTE", "ACEPTADA", "RECHAZADA", "BAJA"])(
    "impide borrar con historial %s",
    async (estado) => {
      actividad.push({
        id: randomUUID(),
        perfilId: proyecto.perfiles[0].id,
        estado,
      });
      const respuesta = await mutar("DELETE");
      expect(respuesta.status).toBe(409);
      expect(respuesta.body.message).toMatch(/cerrar su búsqueda/);
      expect(model.updateOne).not.toHaveBeenCalled();
    },
  );
  test("impide borrar con mensajes aun sin postulaciones", async () => {
    mensajes = true;
    expect((await mutar("DELETE")).status).toBe(409);
    expect(model.updateOne).not.toHaveBeenCalled();
  });
  test("rechaza reducir el límite por debajo de aceptadas y conserva historial al cambiar habilidades", async () => {
    actividad.push(
      ...[false, true].map((esAnonima) => ({
        id: randomUUID(),
        perfilId: proyecto.perfiles[0].id,
        estado: "ACEPTADA",
        esAnonima,
      })),
    );
    expect(
      (
        await mutar("PATCH", {
          nombre: "No debe guardarse",
          limiteColaboraciones: 1,
        })
      ).status,
    ).toBe(409);
    expect(model.updateOne).not.toHaveBeenCalled();
    const respuesta = await mutar("PATCH", {
      habilidadesRequeridas: ["rust"],
      limiteColaboraciones: 2,
      busquedaAbierta: false,
    });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.habilidadesRequeridas).toEqual(["rust"]);
    expect(respuesta.body.postulacionesAceptadas).toHaveLength(2);
    expect(respuesta.body.cuposDisponibles).toBe(0);
    expect(respuesta.body.postulacionesAceptadas[1].personaId).toBeNull();
    expect(
      (await mutar("PATCH", { limiteColaboraciones: null })).body
        .cuposDisponibles,
    ).toBeNull();
    expect(actividad.every((a) => a.estado === "ACEPTADA")).toBe(true);
  });
  test.each(["POST", "PATCH", "DELETE"])(
    "%s se rechaza en proyectos cerrados",
    async (method) => {
      proyecto.cerrar();
      await repo.save(proyecto);
      model.updateOne.mockClear();
      const respuesta = await consultar(
        method,
        method === "DELETE" ? undefined : datos,
        cookieDeColectivo(colectivo.id),
        method === "POST" ? undefined : proyecto.perfiles[0].id,
      );
      expect(respuesta.status).toBe(409);
      expect(model.updateOne).not.toHaveBeenCalled();
    },
  );
  test.each([
    {},
    { busquedaAbierta: null },
    { busquedaAbierta: "false" },
    { cantidadHoras: 1.5 },
    { habilidadesRequeridas: [] },
    { modalidadesColaboracion: [] },
  ])("rechaza edición inválida %j", async (body) => {
    expect((await mutar("PATCH", body)).status).toBe(400);
    expect(model.updateOne).not.toHaveBeenCalled();
  });
  test("lee perfiles antiguos como abiertos sin alterar su documento", async () => {
    delete documentos.get(proyecto.id).perfiles[0].busquedaAbierta;
    const respuesta = await consultar("GET");
    expect(respuesta.body[0].busquedaAbierta).toBe(true);
    expect(model.updateOne).not.toHaveBeenCalled();
  });
});
