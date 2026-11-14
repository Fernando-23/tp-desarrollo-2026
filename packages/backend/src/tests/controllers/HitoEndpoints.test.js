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
import { ProyectoModel } from "../../models/ProyectoModel.js";
import { ProyectoService } from "../../services/ProyectoService.js";
import { HitoService } from "../../services/HitoService.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Hito } from "../../domain/Hito.js";
import { Perfil } from "../../domain/Perfil.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoColectivo } from "../../domain/TipoColectivo.js";
import { generarSwagger } from "../../config/swagger.js";
import "../../docs/ProyectoDocs.js";

const copiar = (value) => deserialize(serialize(value));
const fila = (porcentajeConcrecion, descripcion = "Avance registrado") => ({
  descripcion,
  porcentajeConcrecion,
});

describe("Gestión de hitos: HTTP, dominio y persistencia controlada", () => {
  let server, documentos, model, repo, proyecto, colectivo, hitoService;
  const consultar = (method, path, body, cookie) =>
    new Promise((resolve, reject) => {
      const contenido = body === undefined ? undefined : JSON.stringify(body);
      const req = request(
        {
          hostname: "127.0.0.1",
          port: server.address().port,
          path,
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
          let data = "";
          res.on("data", (parte) => {
            data += parte;
          });
          res.on("end", () =>
            resolve({ status: res.statusCode, body: JSON.parse(data) }),
          );
          res.on("error", reject);
        },
      );
      req.on("error", reject);
      req.end(contenido);
    });
  const guardar = (
    hitos,
    versionHitos = 0,
    cookie = cookieDeColectivo(colectivo.id),
  ) =>
    consultar(
      "PATCH",
      `/api/proyectos/${proyecto.id}/hitos`,
      { versionHitos, hitos },
      cookie,
    );
  const leer = () => consultar("GET", `/api/proyectos/${proyecto.id}`);

  beforeEach(async () => {
    documentos = new Map();
    model = {
      findById: (id) => ({
        lean: async () => copiar(documentos.get(id) ?? null),
      }),
      updateOne: jest.fn(async (filtro, { $set }, options = {}) => {
        const actual = documentos.get(filtro._id);
        const version = actual?.versionHitos ?? null;
        const coincide = filtro.versionHitos?.$in
          ? filtro.versionHitos.$in.includes(version)
          : filtro.versionHitos === version;
        if (!coincide && actual) {
          if (options.upsert)
            throw Object.assign(new Error("Duplicate key"), { code: 11000 });
          return { matchedCount: 0 };
        }
        if (!actual && !options.upsert) return { matchedCount: 0 };
        const siguiente = new ProyectoModel({
          ...actual,
          _id: filtro._id,
          ...$set,
        });
        await siguiente.validate();
        // La comparación y escritura son atómicas, como updateOne en Mongo.
        const vigente = documentos.get(filtro._id);
        const versionVigente = vigente?.versionHitos ?? null;
        const sigueCoincidiendo = filtro.versionHitos?.$in
          ? filtro.versionHitos.$in.includes(versionVigente)
          : filtro.versionHitos === versionVigente;
        if (vigente && !sigueCoincidiendo) {
          if (options.upsert) throw Object.assign(new Error("Duplicate key"), { code: 11000 });
          return { matchedCount: 0 };
        }
        documentos.set(filtro._id, copiar(new ProyectoModel({ ...vigente, _id: filtro._id, ...$set }).toObject()));
        return { matchedCount: actual ? 1 : 0, upsertedCount: actual ? 0 : 1 };
      }),
    };
    colectivo = new Colectivo({
      nombre: "Colectivo de prueba",
      descripcion: "Prueba de hitos",
      tipo: new TipoColectivo({ nombre: "ong" }),
    });
    const react = new Habilidad({
      codigo: "react",
      titulo: "React",
      descripcion: "Interfaces",
    });
    repo = new ProyectoRepository(
      { findById: async () => colectivo },
      { buscarPorCodigo: async () => react },
      model,
    );
    proyecto = new Proyecto({
      titulo: "Proyecto",
      descripcion: "Proyecto comunitario",
      colectivo,
      fechaLimite: new Date(Date.now() + 86400000),
    });
    proyecto.agregarPerfil(
      new Perfil({
        proyecto,
        nombre: "Desarrollo",
        descripcion: "Interfaces comunitarias",
        unidadCompromiso: "HORAS_MENSUALES",
        cantidadHoras: 5,
        modalidadesColaboracion: ["GRATUITA"],
        habilidadesRequeridas: [react],
      }),
    );
    await repo.save(proyecto);
    const proyectoService = new ProyectoService(repo, null, null, null, {
      cargarEnProyectos: async () => {},
    });
    hitoService = new HitoService(repo, proyectoService);
    const app = express();
    app.use(express.json(), cookieParser());
    app.use(
      "/api",
      crearRoutes({ proyectoService, hitoService }, autenticarDePrueba),
    );
    app.use(errorHandler);
    server = createServer(app);
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    model.updateOne.mockClear();
  });
  afterEach(async () => {
    if (server?.listening)
      await new Promise((resolve) => server.close(resolve));
  });

  test("parte sin hitos y crea una secuencia con IDs y fechas del servidor, preservando el proyecto", async () => {
    expect((await leer()).body).toMatchObject({
      hitos: [],
      porcentajeAvance: null,
      versionHitos: 0,
    });
    const anterior = copiar(documentos.get(proyecto.id));
    const inicio = Date.now();
    const resultado = await guardar([
      fila(20, "Diseño aprobado"),
      fila(50, "Primera versión"),
    ]);
    expect(resultado.status).toBe(200);
    expect(resultado.body).toMatchObject({
      versionHitos: 1,
      porcentajeAvance: 50,
    });
    expect(resultado.body.hitos.map((h) => h.porcentajeConcrecion)).toEqual([
      20, 50,
    ]);
    expect(new Set(resultado.body.hitos.map((h) => h.id)).size).toBe(2);
    expect(
      resultado.body.hitos.every((h) => Date.parse(h.fecha) >= inicio),
    ).toBe(true);
    const { hitos, versionHitos, ...resto } = documentos.get(proyecto.id);
    const {
      hitos: previos,
      versionHitos: versionPrevia,
      ...restoPrevio
    } = anterior;
    expect(resto).toEqual(restoPrevio);
    expect(hitos).toHaveLength(2);
    expect(versionHitos).toBe(1);
    expect(previos).toEqual([]);
    expect(versionPrevia).toBe(0);
    expect((await leer()).body.hitos).toEqual(resultado.body.hitos);
  });

  test("reordena y corrige porcentajes juntos sin cambiar fechas ni IDs", async () => {
    const primero = await guardar([fila(20), fila(50)]);
    const [a, b] = primero.body.hitos;
    const invalidos = await guardar(
      [
        { ...fila(50), id: b.id },
        { ...fila(20), id: a.id },
      ],
      1,
    );
    expect(invalidos.body.errores).toBeUndefined();
    expect(invalidos.body.message).toContain("porcentaje");
    expect(invalidos.status).toBe(409);
    expect((await leer()).body.hitos).toEqual(primero.body.hitos);
    const valido = await guardar(
      [
        { ...fila(10, "Hito reubicado"), id: b.id },
        { ...fila(70), id: a.id },
      ],
      1,
    );
    expect(valido.status).toBe(200);
    expect(valido.body).toMatchObject({
      versionHitos: 2,
      porcentajeAvance: 70,
    });
    expect(valido.body.hitos.map((h) => h.id)).toEqual([b.id, a.id]);
    expect(valido.body.hitos.map((h) => h.fecha)).toEqual([b.fecha, a.fecha]);
  });

  test("elimina por omisión, reduce el avance al quitar el último y admite borrar todo", async () => {
    const primera = await guardar([fila(20), fila(50), fila(100)]);
    const [a, b] = primera.body.hitos;
    const resultado = await guardar(
      [
        { ...fila(20), id: a.id },
        { ...fila(50), id: b.id },
      ],
      1,
    );
    expect(resultado.status).toBe(200);
    expect(resultado.body.porcentajeAvance).toBe(50);
    expect(await guardar([], 2)).toMatchObject({
      status: 200,
      body: { versionHitos: 3, hitos: [], porcentajeAvance: null },
    });
  });

  test.each([0, -1, 101, 20.5, "20", null])(
    "rechaza porcentaje inválido %p con un error claro, sin guardar parcialmente",
    async (porcentaje) => {
      const resultado = await guardar([fila(20), fila(porcentaje)]);
      expect(resultado.status).toBe(400);
      expect(
        resultado.body.errores.some((e) =>
          e.mensaje.includes("número entero entre 1 y 100, sin decimales"),
        ),
      ).toBe(true);
      expect(model.updateOne).not.toHaveBeenCalled();
      expect((await leer()).body).toMatchObject({ hitos: [], versionHitos: 0 });
    },
  );

  test.each(
    [
      [50, 20],
      [20, 20],
    ].map((valores) => [valores]),
  )("rechaza porcentajes no crecientes %p sin guardar", async (valores) => {
    expect((await guardar(valores.map((valor) => fila(valor)))).status).toBe(
      409,
    );
    expect(model.updateOne).not.toHaveBeenCalled();
  });

  test("rechaza IDs repetidos o ajenos y campos que el cliente no puede establecer", async () => {
    const primera = await guardar([fila(20)]);
    const id = primera.body.hitos[0].id;
    model.updateOne.mockClear();
    expect(
      (
        await guardar(
          [
            { ...fila(20), id },
            { ...fila(50), id },
          ],
          1,
        )
      ).status,
    ).toBe(409);
    expect((await guardar([{ ...fila(20), id: randomUUID() }], 1)).status).toBe(
      404,
    );
    expect(
      (await guardar([{ ...fila(20), fecha: new Date().toISOString() }], 1))
        .status,
    ).toBe(400);
    expect((await guardar([fila(20, "  ")], 1)).status).toBe(400);
    expect((await guardar([fila(20)], -1)).status).toBe(400);
    expect(model.updateOne).not.toHaveBeenCalled();
  });

  test("impide escrituras sin sesión, con rol colaboradora y desde otro colectivo", async () => {
    const path = `/api/proyectos/${proyecto.id}/hitos`;
    const body = { versionHitos: 0, hitos: [fila(20)] };
    expect((await consultar("PATCH", path, body)).status).toBe(401);
    expect(
      (await consultar("PATCH", path, body, cookieDeColaboradora(randomUUID())))
        .status,
    ).toBe(403);
    expect(
      (await consultar("PATCH", path, body, cookieDeColectivo(randomUUID())))
        .status,
    ).toBe(403);
    await expect(
      hitoService.actualizar(proyecto.id, body, randomUUID()),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(model.updateOne).not.toHaveBeenCalled();
  });

  test("detecta versiones viejas y solo permite una de dos escrituras simultáneas", async () => {
    const respuestas = await Promise.all([
      guardar([fila(20)]),
      guardar([fila(50)]),
    ]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
    const actual = (await leer()).body;
    expect(actual.versionHitos).toBe(1);
    expect(actual.hitos).toHaveLength(1);
    expect((await guardar([fila(80)])).status).toBe(409);
    expect((await leer()).body).toEqual(actual);
  });

  test("un guardado completo anterior no puede pisar hitos recién actualizados", async () => {
    const viejo = await repo.findById(proyecto.id);
    await guardar([fila(50)]);
    viejo.titulo = "Título desde otra pestaña";
    await expect(repo.save(viejo)).rejects.toMatchObject({ statusCode: 409 });
    expect((await leer()).body).toMatchObject({
      titulo: proyecto.titulo,
      porcentajeAvance: 50,
      versionHitos: 1,
    });
  });

  test("lee históricos en cero o decrecientes hasta que el colectivo los corrige explícitamente", async () => {
    proyecto.agregarHito(
      new Hito({
        proyecto,
        descripcion: "Anterior",
        porcentajeConcrecion: 50,
        fecha: new Date("2026-01-01"),
      }),
    );
    proyecto.agregarHito(
      new Hito({
        proyecto,
        descripcion: "Histórico",
        porcentajeConcrecion: 0,
        fecha: new Date("2026-02-01"),
      }),
    );
    await repo.save(proyecto);
    delete documentos.get(proyecto.id).versionHitos;
    const anterior = await leer();
    expect(anterior.body).toMatchObject({
      versionHitos: 0,
      porcentajeAvance: 0,
    });
    const [a, b] = anterior.body.hitos;
    const corregido = await guardar([
      { ...fila(10), id: b.id },
      { ...fila(60), id: a.id },
    ]);
    expect(corregido.status).toBe(200);
    const recargado = (await leer()).body;
    expect(recargado.porcentajeAvance).toBe(60);
    expect(recargado.hitos.map((h) => h.id)).toEqual([b.id, a.id]);
    expect(recargado.hitos.map((h) => h.fecha)).toEqual([b.fecha, a.fecha]);
  });

  test("Swagger declara versión, orden manual, sesión y errores de validación", () => {
    const doc = generarSwagger();
    const operacion = doc.paths["/api/proyectos/{proyectoId}/hitos"].patch;
    expect(operacion.security).toEqual([{ cookieAuth: [] }]);
    expect(Object.keys(operacion.responses)).toEqual(
      expect.arrayContaining(["200", "400", "401", "403", "404", "409"]),
    );
    expect(
      doc.components.schemas.ProyectoDetalleRespuesta.allOf[1].properties.versionHitos.type,
    ).toBe("integer");
  });
});
