import axios from "axios";
import { proyectosService } from "./proyectos";

jest.mock("axios", () => ({ create: jest.fn().mockReturnThis(), request: jest.fn(), isCancel: () => false }));
const project = {
  versionHitos: 0,
  id: "proyecto", titulo: "Mapa", descripcion: "Proyecto comunitario", estado: "PUBLICADO",
  perfiles: [{ id: "perfil", nombre: "Desarrollo", cantidadHoras: 8, unidadCompromiso: "HORAS_MENSUALES", modalidadesColaboracion: ["GRATUITA"], cuposDisponibles: 0, habilidadesRequeridas: ["react"], coincidencia: { nivel: "TOTAL", cantidadRequeridas: 1, cantidadCoincidentes: 1, habilidadesFaltantes: [] }, postulacionesAceptadas: [{ id: "aceptada", estado: "ACEPTADA", personaId: null, esAnonima: true, personaPublica: null }] }],
};
beforeEach(() => jest.clearAllMocks());

test.each([undefined, null, { nivel: "TOTAL" }, {
  nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [{ codigo: "js", titulo: "JS" }],
  habilidadesCoincidentes: [{ codigo: "react", titulo: "React" }], habilidadesOpcionalesCoincidentes: [], cantidadOpcionalesCoincidentes: 1,
}])("no acepta evaluaciones de personas ausentes o inconsistentes: %p", async coincidencia => {
  axios.request.mockResolvedValue({ status: 200, data: [{ id: "persona", habilidades: [], aceptaMensajeriaInterna: true, coincidencia }] });
  await expect(proyectosService.personasCompatibles("proyecto", "perfil")).rejects.toThrow(/compatibilidad.*formato válido/);
});

test.each(["", "   ", " Mapa [solidario] "])("compatibles codifica persona y texto %p, y propaga signal", async query => {
  const signal = new AbortController().signal;
  axios.request.mockResolvedValue({ status: 200, data: [project] });
  await expect(proyectosService.compatibles("persona/id", signal, query)).resolves.toEqual([project]);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: `proyectos/compatibles?colaboradorId=persona%2Fid${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`, signal,
  }));
});

test.each([null, {}, [null], [{ ...project, perfiles: null }], [{ ...project, perfiles: [{ id: "perfil" }] }], [{ ...project, titulo: null }]].map(data => [data]))("rechaza una respuesta incompatible con las tarjetas: %p", async data => {
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(proyectosService.compatibles("persona")).rejects.toThrow(/formato válido/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("el vacío es válido y los errores HTTP no disparan consultas alternativas", async () => {
  axios.request.mockResolvedValueOnce({ status: 200, data: [] });
  await expect(proyectosService.compatibles("persona")).resolves.toEqual([]);
  axios.request.mockResolvedValueOnce({ status: 404, data: { message: "Colaborador no encontrado" } });
  await expect(proyectosService.compatibles("persona")).rejects.toMatchObject({ status: 404 });
  expect(axios.request).toHaveBeenCalledTimes(2);
});

test("admite coincidencias parciales y otros perfiles sin coincidencia en el mismo proyecto", async () => {
  const parcial = { ...project.perfiles[0], habilidadesRequeridas: ["react", "node.js"], coincidencia: {
    nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [{ codigo: "node.js", titulo: "Node.js" }],
  } };
  const resultado = [{ ...project, perfiles: [parcial, { ...project.perfiles[0], id: "otro", coincidencia: null }] }];
  axios.request.mockResolvedValue({ status: 200, data: resultado });
  await expect(proyectosService.compatibles("persona")).resolves.toEqual(resultado);
});

test.each(["listar", "buscar"])("%s evalúa sin exigir algún perfil compatible y mantiene signal", async metodo => {
  const signal = new AbortController().signal;
  const resultado = [{ ...project, perfiles: [{ ...project.perfiles[0], coincidencia: null }], perfilesCoincidentes: ["perfil"] }];
  axios.request.mockResolvedValue({ status: 200, data: resultado });
  const filtros = { colaboradorId: "persona/id", orden: "recientes" };
  const consultar = () => metodo === "listar" ? proyectosService.listar(signal, filtros) : proyectosService.buscar("Mapa", signal, filtros);
  await expect(consultar()).resolves.toEqual(resultado);
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({
    url: `${metodo === "listar" ? "proyectos?" : "proyectos/buscador?q=Mapa&"}orden=recientes&colaboradorId=persona%2Fid`, signal,
  }));
  const sinEvaluar = { ...resultado[0].perfiles[0] };
  delete sinEvaluar.coincidencia;
  axios.request.mockResolvedValue({ status: 200, data: [{ ...project, perfiles: [sinEvaluar] }] });
  await expect(consultar()).rejects.toThrow(/válid/);
  axios.request.mockResolvedValue({ status: 200, data: [{ ...project, perfiles: [], perfilesCoincidentes: [] }] });
  await expect(consultar()).resolves.toHaveLength(1);
});

test.each(["listar", "buscar"])("%s rechaza perfiles incompletos o IDs de filtros inexistentes", async metodo => {
  const consultar = () => metodo === "listar" ? proyectosService.listar() : proyectosService.buscar("Mapa");
  for (const cambio of [{ cantidadHoras: undefined }, { modalidadesColaboracion: null }, { cuposDisponibles: -1 }]) {
    axios.request.mockResolvedValue({ status: 200, data: [{ ...project, perfiles: [{ ...project.perfiles[0], ...cambio }] }] });
    await expect(consultar()).rejects.toThrow(/válid/);
  }
  axios.request.mockResolvedValue({ status: 200, data: [{ ...project, perfilesCoincidentes: ["inexistente"] }] });
  await expect(consultar()).rejects.toThrow(/válid/);
});

test.each([
  undefined, {}, { ...project.perfiles[0].coincidencia, nivel: "OTRO" },
  { ...project.perfiles[0].coincidencia, cantidadCoincidentes: 0 },
  { ...project.perfiles[0].coincidencia, cantidadCoincidentes: 2 },
  { ...project.perfiles[0].coincidencia, cantidadRequeridas: "1" },
  { ...project.perfiles[0].coincidencia, habilidadesFaltantes: [null] },
  { ...project.perfiles[0].coincidencia, habilidadesFaltantes: [{ codigo: "node.js" }] },
  { ...project.perfiles[0].coincidencia, nivel: "PARCIAL" },
  { ...project.perfiles[0].coincidencia, cantidadRequeridas: 2 },
  null,
])("rechaza coincidencias ausentes o inconsistentes: %p", async coincidencia => {
  axios.request.mockResolvedValue({ status: 200, data: [{ ...project, perfiles: [{ ...project.perfiles[0], coincidencia }] }] });
  await expect(proyectosService.compatibles("persona")).rejects.toThrow(/formato válido/);
});

test.each(["listar", "buscar", "compatibles"])("%s envía todos los filtros y conserva la cancelación", async metodo => {
  const signal = new AbortController().signal;
  const filtros = { habilidades: ["react", "node.js"], modalidad: "GRATUITA", orden: "antiguos", abiertos: true };
  axios.request.mockResolvedValue({ status: 200, data: [project] });
  if (metodo === "listar") await proyectosService.listar(signal, filtros);
  if (metodo === "buscar") await proyectosService.buscar("Mapa solidario", signal, filtros);
  if (metodo === "compatibles") await proyectosService.compatibles("persona", signal, "Mapa solidario", filtros);
  const { url, signal: recibido } = axios.request.mock.calls[0][0];
  const params = new URLSearchParams(url.split("?")[1]);
  expect(params.getAll("habilidades")).toEqual(["react", "node.js"]);
  expect(params.get("modalidad")).toBe("GRATUITA");
  expect(params.get("orden")).toBe("antiguos");
  expect(params.get("abiertos")).toBe("1");
  if (metodo !== "listar") expect(params.get("q")).toBe("Mapa solidario");
  expect(recibido).toBe(signal);
});

test.each([undefined, -1, "1", 1.5])("rechaza cupos ausentes o inválidos en detalle y compatibles: %p", async cuposDisponibles => {
  const data = { ...project, perfiles: [{ ...project.perfiles[0], cuposDisponibles }], hitos: [], porcentajeAvance: null };
  axios.request.mockResolvedValueOnce({ status: 200, data }).mockResolvedValueOnce({ status: 200, data: [data] });
  await expect(proyectosService.obtener("proyecto")).rejects.toThrow(/detalle de proyecto válido/);
  await expect(proyectosService.compatibles("persona")).rejects.toThrow(/formato válido/);
});

test("admite identidad pública mínima y cupos ilimitados, y rechaza identidad en participaciones anónimas", async () => {
  const perfil = { ...project.perfiles[0], cuposDisponibles: null, postulacionesAceptadas: [{
    id: "publica", estado: "ACEPTADA", personaId: "persona", esAnonima: false, personaPublica: { id: "persona", nombreFantasia: "Nube" },
  }] };
  axios.request.mockResolvedValueOnce({ status: 200, data: [{ ...project, perfiles: [perfil] }] });
  await expect(proyectosService.compatibles("persona")).resolves.toHaveLength(1);
  perfil.postulacionesAceptadas[0].esAnonima = true;
  axios.request.mockResolvedValueOnce({ status: 200, data: [{ ...project, perfiles: [perfil] }] });
  await expect(proyectosService.compatibles("persona")).rejects.toThrow(/formato válido/);
});

test("guarda el historial completo por PATCH con su versión y sin inventar fechas", async () => {
  const body = { versionHitos: 2, hitos: [{ id: "hito", descripcion: "Primera entrega", porcentajeConcrecion: 50 }] };
  const resultado = { id: "proyecto/id", versionHitos: 3, hitos: [{ ...body.hitos[0], fecha: "2026-01-01T00:00:00.000Z" }], porcentajeAvance: 50 };
  axios.request.mockResolvedValue({ status: 200, data: resultado });
  await expect(proyectosService.guardarHitos("proyecto/id", body)).resolves.toEqual(resultado);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({ url: "proyectos/proyecto%2Fid/hitos", method: "PATCH", data: body }));
});

test.each([null, {}, { id: "proyecto", versionHitos: 0, hitos: [], porcentajeAvance: null }, { id: "otro", versionHitos: 1, hitos: [], porcentajeAvance: null }])("rechaza una respuesta de guardado inválida %p", async data => {
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(proyectosService.guardarHitos("proyecto", { versionHitos: 0, hitos: [] })).rejects.toThrow(/Recargá el historial/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

const pagina = (items, cambios = {}) => ({ items, total: items.length, pagina: 2, limite: 12, totalPaginas: 1, ...cambios });
const consultarPagina = (metodo, filtros) => metodo === "listar" ? proyectosService.listar(undefined, filtros)
  : metodo === "buscar" ? proyectosService.buscar("Mapa", undefined, filtros)
    : proyectosService.compatibles("persona", undefined, "", filtros);

test.each(["listar", "buscar", "compatibles"])("%s pide la página y devuelve items con el total", async metodo => {
  const respuesta = pagina([project], { total: 25, totalPaginas: 3 });
  axios.request.mockResolvedValue({ status: 200, data: respuesta });
  await expect(consultarPagina(metodo, { orden: "recientes", pagina: 2, limite: 12 })).resolves.toEqual(respuesta);
  const params = new URLSearchParams(axios.request.mock.calls.at(-1)[0].url.split("?")[1]);
  expect(params.get("pagina")).toBe("2");
  expect(params.get("limite")).toBe("12");
});

test.each([
  ["un array sin paginar", [project]],
  ["items que no son array", pagina([project], { items: null })],
  ["un total fraccionario", pagina([project], { total: 1.5 })],
  ["otra página", pagina([project], { pagina: 3 })],
  ["más items que el límite", pagina([project, project], { limite: 1 })],
])("con página rechaza %s", async (_, data) => {
  for (const metodo of ["listar", "buscar", "compatibles"]) {
    axios.request.mockResolvedValue({ status: 200, data });
    await expect(consultarPagina(metodo, { pagina: 2, limite: 12 })).rejects.toThrow(/válid/);
  }
});

test("con página también valida cada proyecto de items", async () => {
  axios.request.mockResolvedValue({ status: 200, data: pagina([{ ...project, perfiles: [{ ...project.perfiles[0], cuposDisponibles: -1 }] }]) });
  await expect(consultarPagina("listar", { pagina: 2 })).rejects.toThrow(/válid/);
});

test("sin página no envía pagina ni limite y conserva el array", async () => {
  axios.request.mockResolvedValue({ status: 200, data: [project] });
  await expect(proyectosService.listar(undefined, { limite: 12 })).resolves.toEqual([project]);
  expect(axios.request.mock.calls.at(-1)[0].url).toBe("proyectos");
});
