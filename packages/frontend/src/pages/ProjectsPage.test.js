import React from "react";
import axios from "axios";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import * as sonner from "sonner";
import { Toaster } from "sonner";
import { useActor } from "../hooks/useActor";
import { proyectosService as proyectosMock } from "../services/api";
import ProjectsPage, { PROYECTOS_POR_PAGINA, limpiarFiltrosURL } from "./ProjectsPage";
import { habilidadesService } from "../services/habilidades";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));

jest.mock("axios", () => require("../testUtils/axiosMock").crearAxiosMock());
const project = (id, changes = {}) => ({
  id,
  titulo: "Mapa solidario",
  descripcion: "Una red para organizar aportes en los barrios.",
  colectivo: "Red Sur",
  colectivoId: "colectivo-real",
  estado: "PUBLICADO",
  fechaLimite: "2020-01-01T00:00:00.000Z",
  busquedaAbierta: true,
  busquedaAbiertaHasta: null,
  perfiles: [
    {
      id: "rol-frontend",
      nombre: "Desarrollo frontend",
      cantidadHoras: 8,
      unidadCompromiso: "HORAS_MENSUALES",
      modalidadesColaboracion: ["GRATUITA"],
      cuposDisponibles: 1,
      habilidadesRequeridas: ["javascript", "react"],
      coincidencia: { nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [{ codigo: "javascript", titulo: "JavaScript" }] },
      postulacionesAceptadas: [
        { id: "aceptada-1", estado: "ACEPTADA", personaId: "misma-persona", esAnonima: false, personaPublica: { id: "misma-persona", nombreFantasia: "Nube" } },
      ],
    },
    {
      id: "rol-web",
      nombre: "Desarrollo web",
      cantidadHoras: 10,
      unidadCompromiso: "HORAS_SEMANALES",
      modalidadesColaboracion: ["GRATUITA", "CON_POSIBILIDAD_CONTRATACION"],
      cuposDisponibles: null,
      habilidadesRequeridas: ["react"],
      coincidencia: { nivel: "TOTAL", cantidadRequeridas: 1, cantidadCoincidentes: 1, habilidadesFaltantes: [] },
      postulacionesAceptadas: [
        {
          id: "aceptada-2",
          estado: "ACEPTADA",
          personaId: null,
          esAnonima: true,
          personaPublica: null,
        },
      ],
    },
  ],
  ...changes,
});
const response = (data, status = 200) => ({
  status,
  data,
});
const showPage = (props = {}, entry = "/proyectos") =>
  render(
    <MemoryRouter
      initialEntries={[entry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProjectsPage {...props} />
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.spyOn(habilidadesService, "listar").mockResolvedValue([{ codigo: "react", titulo: "React" }, { codigo: "javascript", titulo: "JavaScript" }]);
  useActor.mockReturnValue({
    actor: null,
    isOrganization: false,
    isCollaborator: false,
    canManageProject: () => false,
  });
  axios.request
    .mockReset()
    .mockResolvedValue(response([project("proyecto-real")]));
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each([null, "colectivo", "colaboradora"])(
  "consulta las mismas tarjetas reales para el actor %p sin usar el listado mock",
  async (tipo) => {
    const actor = tipo ? { id: "actor-de-prueba", tipo } : null;
    useActor.mockReturnValue({
      actor,
      isOrganization: tipo === "colectivo",
      isCollaborator: tipo === "colaboradora",
      canManageProject: () => false,
    });
    const mock = jest.spyOn(proyectosMock, "listar");
    showPage();

    expect(
      await screen.findByRole("link", { name: "Mapa solidario" }),
    ).toHaveAttribute("href", "/proyectos/proyecto-real");
    expect(screen.getByText("Red Sur")).toBeInTheDocument();
    expect(
      screen.getByText("2 perfiles · 2 participaciones"),
    ).toBeInTheDocument();
    expect(within(screen.getByRole("article")).getAllByText("React")).toHaveLength(1);
    expect(screen.getByText("1 proyectos para explorar")).toBeInTheDocument();
    expect(screen.getByRole("heading", {
      name: tipo === "colectivo" ? "Explorá proyectos publicados" : "Buscá tu próximo proyecto",
    })).toBeInTheDocument();
    if (tipo === "colectivo") expect(screen.queryByText("ENCONTRÁ DÓNDE APORTAR")).toBeNull();
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({ url: `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}${tipo === "colaboradora" ? "&colaboradorId=actor-de-prueba" : ""}`, signal: expect.anything() }),
    );
    expect(mock).not.toHaveBeenCalled();
  },
);

test("muestra carga hasta recibir el listado", async () => {
  let resolve;
  axios.request.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  showPage();
  expect(screen.getByText("Cargando información…")).toHaveAttribute("role", "status");
  await waitFor(() => expect(axios.request).toHaveBeenCalled());

  await act(async () => resolve(response([project("real")])));
  expect(
    await screen.findByText("1 proyectos para explorar"),
  ).toBeInTheDocument();
});

test("busca por HTTP título, descripción, colectivo y habilidad conservando las participaciones", async () => {
  axios.request.mockImplementation(({ url }) => {
    const q = new URLSearchParams(url.split("?")[1]).get("q");
    return Promise.resolve(response(q === "sin coincidencias" ? [] : [project("proyecto-real")]));
  });
  showPage();
  await screen.findByText("1 proyectos para explorar");
  const input = screen.getByRole("searchbox", { name: "Buscar proyectos" });
  for (const query of ["Mapa", "barrios", "Red Sur", "react"]) {
    userEvent.clear(input);
    userEvent.type(input, query);
    userEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({
      url: `proyectos/buscador?q=${encodeURIComponent(query)}&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, signal: expect.any(AbortSignal),
    })));
    expect(await screen.findByText("2 perfiles · 2 participaciones")).toBeInTheDocument();
  }
  userEvent.clear(input);
  userEvent.type(input, "sin coincidencias");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByText("0 proyectos para explorar")).toBeInTheDocument();
  expect(screen.getByText("No hay coincidencias. Probá ajustar los filtros.")).toBeInTheDocument();
  userEvent.clear(input);
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByText("1 proyectos para explorar")).toBeInTheDocument();
  expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual([
    `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, `proyectos/buscador?q=Mapa&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, `proyectos/buscador?q=barrios&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`,
    `proyectos/buscador?q=Red%20Sur&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, `proyectos/buscador?q=react&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, `proyectos/buscador?q=sin%20coincidencias&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`,
  ]);
});

test("editar texto no busca automáticamente aunque pase tiempo; Buscar aplica el formulario", async () => {
  jest.useFakeTimers();
  showPage();
  await screen.findByText("1 proyectos para explorar");
  const input = screen.getByRole("searchbox", { name: "Buscar proyectos" });
  userEvent.type(input, "rea");
  act(() => jest.advanceTimersByTime(300));
  userEvent.type(input, "ct");
  act(() => jest.advanceTimersByTime(399));
  expect(axios.request).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(5000));
  expect(axios.request).toHaveBeenCalledTimes(1);
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("1 proyectos para explorar");
  expect(axios.request).toHaveBeenCalledTimes(2);
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/buscador?q=react&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
});

test("Con búsqueda abierta delega la apertura efectiva al backend y no vuelve a filtrar la página", async () => {
  const abiertos = [project("abierto"), project("futuro", { titulo: "Búsqueda futura", busquedaAbiertaHasta: "2099-01-01T00:00:00.000Z" })];
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url.includes("abiertos=1") ? abiertos : [
    ...abiertos,
    project("cerrado", { titulo: "Proyecto cerrado", estado: "CERRADO" }),
    project("deshabilitado", { titulo: "Búsqueda deshabilitada", busquedaAbierta: false }),
    project("vencido", { titulo: "Búsqueda vencida", busquedaAbiertaHasta: "2020-01-01T00:00:00.000Z" }),
  ])));
  showPage();
  await screen.findByText("5 proyectos para explorar");
  userEvent.click(
    screen.getByRole("checkbox", { name: "Con búsqueda abierta" }),
  );
  expect(screen.getByText("5 proyectos para explorar")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(1);
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("2 proyectos para explorar");
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?orden=recientes&abiertos=1&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
  expect(screen.getByRole("link", { name: "Mapa solidario" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Búsqueda futura" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Proyecto cerrado" })).toBeNull();
  expect(axios.request).toHaveBeenCalledTimes(2);
});

test("muestra el vacío real y admite proyectos sin perfiles", async () => {
  axios.request.mockResolvedValueOnce(response([]));
  const view = showPage();
  expect(
    await screen.findByText(
      "Todavía no hay proyectos publicados para explorar.",
    ),
  ).toBeInTheDocument();
  view.unmount();

  axios.request.mockResolvedValueOnce(
    response([project("sin-roles", { perfiles: [] })]),
  );
  showPage();
  expect(
    await screen.findByText("0 perfiles · 0 participaciones"),
  ).toBeInTheDocument();
});

test("muestra el error HTTP y reintenta sin recurrir al mock", async () => {
  const mock = jest.spyOn(proyectosMock, "listar");
  axios.request.mockResolvedValueOnce(
    response({ message: "El catálogo no está disponible." }, 503),
  );
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El catálogo no está disponible.",
  );
  expect(screen.queryByRole("link", { name: "Mapa solidario" })).toBeNull();
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(
    await screen.findByText("1 proyectos para explorar"),
  ).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(2);
  expect(mock).not.toHaveBeenCalled();
});

test("rechaza un cuerpo que no es el array del contrato", async () => {
  axios.request.mockResolvedValue(response({ proyectos: [] }));
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El servidor no devolvió un listado de proyectos válido.",
  );
});

test("cancela la lectura al desmontar la pantalla", async () => {
  axios.request.mockReturnValue(new Promise(() => {}));
  const view = showPage();
  await waitFor(() => expect(axios.request).toHaveBeenCalledTimes(1));
  const signal = axios.request.mock.calls[0][0].signal;
  expect(signal.aborted).toBe(false);
  view.unmount();
  expect(signal.aborted).toBe(true);
});

test("Mis proyectos consulta el endpoint del colectivo y conserva sus tarjetas y accesos de creación", async () => {
  useActor.mockReturnValue({
    actor: { id: "colectivo-real", tipo: "colectivo" },
    isOrganization: true,
    isCollaborator: false,
    canManageProject: (value) => value.colectivoId === "colectivo-real",
  });
  const mock = jest.spyOn(proyectosMock, "listar");
  axios.request.mockResolvedValue(response([project("propio")]));
  showPage({ ownOnly: true }, "/mis-proyectos");
  expect(
    await screen.findByText("1 proyectos de tu colectivo"),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Mapa solidario" })).toHaveAttribute(
    "href",
    "/proyectos/propio",
  );
  expect(
    screen.getByText("2 perfiles · 2 participaciones"),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Crear proyecto/ })).toHaveAttribute(
    "href",
    "/proyectos/nuevo",
  );
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "colectivos/colectivo-real/proyectos",
      signal: expect.any(AbortSignal),
    }),
  );
  expect(mock).not.toHaveBeenCalled();
});

const seleccionarColectivo = (id = "colectivo-real") =>
  useActor.mockReturnValue({
    actor: { id, tipo: "colectivo" },
    isOrganization: true,
    isCollaborator: false,
    canManageProject: (value) => value.colectivoId === id,
  });

test("Mis proyectos busca en el servidor dentro del colectivo y filtra apertura localmente", async () => {
  seleccionarColectivo();
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(
    url.endsWith("q=javascript%20inexistente") ? [] : [
      project("propio"), project("cerrado", { titulo: "Proyecto cerrado", estado: "CERRADO" }),
    ],
  )));
  showPage({ ownOnly: true }, "/mis-proyectos");
  await screen.findByText("2 proyectos de tu colectivo");
  userEvent.type(screen.getByRole("searchbox", { name: "Buscar proyectos" }), "javascript");
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({
    url: "colectivos/colectivo-real/proyectos?q=javascript",
  })));
  await screen.findByText("2 proyectos de tu colectivo");
  userEvent.click(screen.getByRole("checkbox", { name: "Con búsqueda abierta" }));
  expect(screen.getByText("1 proyectos de tu colectivo")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Proyecto cerrado" })).toBeNull();
  expect(axios.request).toHaveBeenCalledTimes(2);
  userEvent.type(screen.getByRole("searchbox"), " inexistente");
  expect(await screen.findByText("No hay coincidencias. Probá ajustar los filtros.")).toBeInTheDocument();
  expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual([
    "colectivos/colectivo-real/proyectos", "colectivos/colectivo-real/proyectos?q=javascript",
    "colectivos/colectivo-real/proyectos?q=javascript%20inexistente",
  ]);
});

test.each([null, "colaboradora"])("Mis proyectos no consulta el buscador global sin colectivo, incluso con q (actor %p)", async tipo => {
  useActor.mockReturnValue({ actor: tipo ? { id: "persona-real", tipo } : null, canManageProject: () => false });
  showPage({ ownOnly: true }, "/mis-proyectos?q=react");
  expect(await screen.findByText("0 proyectos de tu colectivo")).toBeInTheDocument();
  expect(axios.request).not.toHaveBeenCalled();
});

test("buscar en Mis proyectos también rechaza una respuesta ajena", async () => {
  seleccionarColectivo();
  axios.request.mockResolvedValue(response([project("ajeno", { colectivoId: "otro" })]));
  showPage({ ownOnly: true }, "/mis-proyectos?q=react");
  expect(await screen.findByRole("alert")).toHaveTextContent("proyectos del colectivo en un formato válido");
  expect(screen.queryByRole("link", { name: "Mapa solidario" })).toBeNull();
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({ url: "colectivos/colectivo-real/proyectos?q=react" }));
});

test("un error de búsqueda reintenta el mismo texto y no muestra datos mock", async () => {
  const mock = jest.spyOn(proyectosMock, "listar");
  axios.request.mockResolvedValueOnce(response({ message: "Buscador no disponible" }, 503));
  showPage({}, "/proyectos?q=react");
  expect(await screen.findByRole("alert")).toHaveTextContent("Buscador no disponible");
  expect(screen.queryByRole("article")).toBeNull();
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("2 perfiles · 2 participaciones")).toBeInTheDocument();
  expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual([`proyectos/buscador?q=react&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, `proyectos/buscador?q=react&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`]);
  expect(mock).not.toHaveBeenCalled();
});

test("cancela la búsqueda anterior y descarta su respuesta tardía al cambiar el texto", async () => {
  let resolveFirst, firstSignal;
  axios.request.mockImplementation(({ url, signal }) => {
    if (url.includes("q=primera")) {
      firstSignal = signal;
      return new Promise(resolve => { resolveFirst = resolve; });
    }
    return Promise.resolve(response([project("segunda", { titulo: "Resultado vigente" })]));
  });
  showPage({}, "/proyectos?q=primera");
  await waitFor(() => expect(axios.request).toHaveBeenCalledTimes(1));
  const input = screen.getByRole("searchbox");
  userEvent.clear(input);
  userEvent.type(input, "segunda");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByRole("link", { name: "Resultado vigente" })).toBeInTheDocument();
  expect(firstSignal.aborted).toBe(true);
  await act(async () => resolveFirst(response([project("primera", { titulo: "Resultado viejo" })])));
  expect(screen.queryByRole("link", { name: "Resultado viejo" })).toBeNull();
});

test("Mis proyectos muestra el vacío real conservando los enlaces de creación", async () => {
  seleccionarColectivo();
  axios.request.mockResolvedValue(response([]));
  showPage({ ownOnly: true }, "/mis-proyectos");
  expect(
    await screen.findByText("0 proyectos de tu colectivo"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Crear mi primer proyecto" }),
  ).toHaveAttribute("href", "/proyectos/nuevo");
  expect(
    screen.getByRole("link", { name: /\+ Crear proyecto/ }),
  ).toHaveAttribute("href", "/proyectos/nuevo");
});

test.each([400, 404, 503])(
  "Mis proyectos muestra el error HTTP %s y reintenta sin catálogo general ni mocks",
  async (status) => {
    seleccionarColectivo();
    const mock = jest.spyOn(proyectosMock, "listar");
    axios.request.mockResolvedValueOnce(
      response(
        { message: "No se pudieron consultar los proyectos del colectivo." },
        status,
      ),
    );
    showPage({ ownOnly: true }, "/mis-proyectos");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudieron consultar los proyectos del colectivo.",
    );
    userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByText("1 proyectos de tu colectivo");
    expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual([
      "colectivos/colectivo-real/proyectos",
      "colectivos/colectivo-real/proyectos",
    ]);
    expect(mock).not.toHaveBeenCalled();
  },
);

test("Mis proyectos rechaza una respuesta que contiene proyectos de otro colectivo", async () => {
  seleccionarColectivo();
  axios.request.mockResolvedValue(
    response([
      project("ajeno", { colectivoId: "otro", titulo: "Proyecto ajeno" }),
    ]),
  );
  showPage({ ownOnly: true }, "/mis-proyectos");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "proyectos del colectivo en un formato válido",
  );
  expect(screen.queryByRole("link", { name: "Proyecto ajeno" })).toBeNull();
});

test("cambiar de colectivo cancela la consulta y descarta la respuesta anterior de Mis proyectos", async () => {
  seleccionarColectivo();
  let completarPrimera;
  axios.request.mockReturnValueOnce(
    new Promise((resolve) => {
      completarPrimera = resolve;
    }),
  );
  const view = showPage({ ownOnly: true }, "/mis-proyectos");
  await waitFor(() => expect(axios.request).toHaveBeenCalledTimes(1));
  const primeraSignal = axios.request.mock.calls[0][0].signal;
  seleccionarColectivo("otro-colectivo");
  axios.request.mockResolvedValue(
    response([
      project("otro", {
        colectivoId: "otro-colectivo",
        titulo: "Proyecto del segundo colectivo",
      }),
    ]),
  );
  view.rerender(
    <MemoryRouter
      initialEntries={["/mis-proyectos"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProjectsPage ownOnly />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("link", { name: "Proyecto del segundo colectivo" }),
  ).toBeInTheDocument();
  expect(primeraSignal.aborted).toBe(true);
  expect(axios.request).toHaveBeenLastCalledWith(
    expect.objectContaining({ url: "colectivos/otro-colectivo/proyectos" }),
  );
  await act(async () => completarPrimera(response([project("anterior")])));
  expect(screen.queryByRole("link", { name: "Mapa solidario" })).toBeNull();
});

test("el filtro compatible consulta al backend con el actor activo y no utiliza datos mock", async () => {
  useActor.mockReturnValue({
    actor: { id: "persona-mock", tipo: "colaboradora" },
    isOrganization: false,
    isCollaborator: true,
    canManageProject: () => false,
  });
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url === "colaboradores/persona-mock"
    ? { id: "persona-mock", habilidades: [{ codigo: "react", titulo: "React" }], aceptaMensajeriaInterna: false }
    : [project("proyecto-real")])));
  const mock = jest.spyOn(proyectosMock, "compatibles");
  showPage({}, "/proyectos?compatibles=1");
  expect(
    await screen.findByText("1 proyectos para explorar"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("checkbox", { name: "Compatibles conmigo" }),
  ).toBeChecked();
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/compatibles?colaboradorId=persona-mock&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
  expect(screen.queryByText(/estará disponible próximamente/)).toBeNull();
  expect(mock).not.toHaveBeenCalled();
});

const seleccionarPersona = (id = "persona-real") => useActor.mockReturnValue({
  actor: { id, tipo: "colaboradora" }, isCollaborator: true, isOrganization: false, canManageProject: () => false,
});
const person = (id = "persona-real", habilidades = [{ codigo: "react", titulo: "React" }]) => ({ id, habilidades, aceptaMensajeriaInterna: false });

test("prepara todos los filtros sin consultar y aplica la combinación al buscar, incluso al repetirla", async () => {
  seleccionarPersona();
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url.startsWith("colaboradores/") ? person() : [project("real", { perfilesCoincidentes: ["rol-web"] })])));
  showPage();
  await screen.findByText("1 proyectos para explorar");
  userEvent.type(screen.getByRole("searchbox"), "Mapa");
  userEvent.click(screen.getByText("Todas las habilidades"));
  userEvent.click(await screen.findByRole("checkbox", { name: "React" }));
  userEvent.selectOptions(screen.getByRole("combobox", { name: "Modalidad" }), "GRATUITA");
  userEvent.selectOptions(screen.getByRole("combobox", { name: "Ordenar por" }), "antiguos");
  userEvent.click(screen.getByRole("checkbox", { name: "Con búsqueda abierta" }));
  userEvent.click(screen.getByRole("checkbox", { name: "Compatibles conmigo" }));
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Coincidencia TOTAL")).toBeInTheDocument();
  expect(screen.getByText("1 proyectos para explorar")).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("Coincidencia TOTAL");
  expect(screen.queryByText("Coincidencia PARCIAL")).toBeNull();
  const ultima = axios.request.mock.calls.at(-1)[0].url;
  expect(ultima).toBe(`proyectos/compatibles?colaboradorId=persona-real&q=Mapa&habilidades=react&modalidad=GRATUITA&orden=antiguos&abiertos=1&pagina=1&limite=${PROYECTOS_POR_PAGINA}`);
  const cantidad = axios.request.mock.calls.length;
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("Coincidencia TOTAL");
  expect(axios.request).toHaveBeenCalledTimes(cantidad + 2);
  expect(axios.request.mock.calls.at(-1)[0].url).toBe(ultima);
});

test("mantiene una tarjeta por proyecto y muestra la coincidencia de cada perfil sin mezclar requeridas", async () => {
  seleccionarPersona();
  const proyecto = project("mixto");
  proyecto.perfiles.push({ ...proyecto.perfiles[0], id: "rol-python", nombre: "Datos en Python", cuposDisponibles: 0, habilidadesRequeridas: ["python"], postulacionesAceptadas: [], coincidencia: null });
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url.startsWith("colaboradores/") ? person() : [proyecto])));
  showPage({}, "/proyectos?compatibles=1");

  await screen.findByText("1 proyectos para explorar");
  const tarjeta = screen.getByRole("article");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(within(tarjeta).getByRole("link", { name: "Mapa solidario" })).toBeInTheDocument();
  expect(within(tarjeta).getByText("Desarrollo frontend")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Coincidencia PARCIAL")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Cubrís 1 de 2 habilidades requeridas.")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Te falta: JavaScript.")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Desarrollo web")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Coincidencia TOTAL")).toBeInTheDocument();
  expect(within(tarjeta).getByText("1 cupo disponible")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Cupos sin límite")).toBeInTheDocument();
  expect(within(tarjeta).getByText("Cubrís 1 de 1 habilidades requeridas.")).toBeInTheDocument();
  expect(within(tarjeta).queryByText("Datos en Python")).toBeNull();

  userEvent.click(screen.getByRole("checkbox", { name: "Compatibles conmigo" }));
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}&colaboradorId=persona-real` })));
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getByText("Coincidencia TOTAL")).toBeInTheDocument();
  expect(screen.getByText("Coincidencia PARCIAL")).toBeInTheDocument();
  expect(screen.getByText("Datos en Python")).toBeInTheDocument();
  expect(screen.getByText("Sin coincidencia")).toBeInTheDocument();
});

test("combina texto, compatibilidad y apertura; desactivar compatibilidad conserva los otros filtros", async () => {
  seleccionarPersona();
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url.startsWith("colaboradores/") ? person() : [
    project("abierto"), ...(url.includes("abiertos=1") ? [] : [project("cerrado-busqueda", { titulo: "Búsqueda deshabilitada", busquedaAbierta: false })]),
  ])));
  showPage();
  await screen.findByText("2 proyectos para explorar");
  userEvent.type(screen.getByRole("searchbox"), "Mapa");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/buscador?q=Mapa&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}&colaboradorId=persona-real` })));
  userEvent.click(screen.getByRole("checkbox", { name: "Compatibles conmigo" }));
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/compatibles?colaboradorId=persona-real&q=Mapa&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` })));
  await screen.findByText("2 proyectos para explorar");
  const count = axios.request.mock.calls.length;
  userEvent.click(screen.getByRole("checkbox", { name: "Con búsqueda abierta" }));
  expect(screen.getByText("2 proyectos para explorar")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(count);
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("1 proyectos para explorar");
  userEvent.click(screen.getByRole("checkbox", { name: "Compatibles conmigo" }));
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/buscador?q=Mapa&orden=recientes&abiertos=1&pagina=1&limite=${PROYECTOS_POR_PAGINA}&colaboradorId=persona-real` })));
  expect(await screen.findByText("1 proyectos para explorar")).toBeInTheDocument();
  expect(screen.getByRole("searchbox")).toHaveValue("Mapa");
  expect(screen.getByRole("checkbox", { name: "Con búsqueda abierta" })).toBeChecked();
  userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  expect(screen.getByText("1 proyectos para explorar")).toBeInTheDocument();
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(screen.getByRole("checkbox", { name: "Con búsqueda abierta" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Compatibles conmigo" })).not.toBeChecked();
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("2 proyectos para explorar");
});

test.each([null, "colectivo", "colaboradora"])("muestra los perfiles desde la carga inicial sin buscar ni activar compatibilidad (%s)", async tipo => {
  useActor.mockReturnValue({ actor: tipo ? { id: "persona-real", tipo } : null, isCollaborator: tipo === "colaboradora", canManageProject: () => false });
  const proyecto = project("inicial");
  proyecto.perfiles.push({ ...proyecto.perfiles[0], id: "otro", nombre: "Sin habilidades compartidas", coincidencia: null });
  axios.request.mockResolvedValue(response([proyecto]));
  showPage();
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getByText("Desarrollo frontend")).toBeInTheDocument();
  expect(screen.getAllByText("8 horas mensuales")).toHaveLength(2);
  expect(screen.getByText("10 horas semanales")).toBeInTheDocument();
  expect(within(screen.getByRole("article")).getAllByText("Gratuita")).toHaveLength(3);
  expect(within(screen.getByRole("article")).getByText("Con posibilidad de contratación")).toBeInTheDocument();
  expect(screen.getByText("Cupos sin límite")).toBeInTheDocument();
  expect(screen.getByText("Sin habilidades compartidas")).toBeInTheDocument();
  if (tipo === "colaboradora") {
    expect(screen.getByText("Coincidencia TOTAL")).toBeInTheDocument();
    expect(screen.getByText("Coincidencia PARCIAL")).toBeInTheDocument();
    expect(screen.getByText("Te falta: JavaScript.")).toBeInTheDocument();
    expect(screen.getByText("Sin coincidencia")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Compatibles conmigo" })).not.toBeChecked();
  } else {
    expect(screen.queryByText(/Coincidencia TOTAL|Coincidencia PARCIAL|Sin coincidencia/)).toBeNull();
  }
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("los filtros muestran únicamente los perfiles indicados por el backend aun sin coincidencia", async () => {
  seleccionarPersona();
  const proyecto = project("filtrado", { perfilesCoincidentes: ["rol-frontend"] });
  proyecto.perfiles[0].coincidencia = null;
  axios.request.mockResolvedValue(response([proyecto]));
  showPage({}, "/proyectos?modalidad=GRATUITA");
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getByText("Desarrollo frontend")).toBeInTheDocument();
  expect(screen.getByText("Sin coincidencia")).toBeInTheDocument();
  expect(screen.queryByText("Desarrollo web")).toBeNull();
});

test("una colaboradora sin habilidades puede explorar y ve perfiles sin coincidencia", async () => {
  seleccionarPersona();
  const proyecto = project("sin-coincidencia");
  proyecto.perfiles.forEach(perfil => { perfil.coincidencia = null; });
  axios.request.mockResolvedValue(response([proyecto]));
  showPage();
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getAllByText("Sin coincidencia")).toHaveLength(2);
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request.mock.calls[0][0].url).toBe(`proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}&colaboradorId=persona-real`);
});

test("restaura los filtros de la URL y permite quitar el texto sin desactivar compatibilidad", async () => {
  seleccionarPersona();
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url.startsWith("colaboradores/") ? person() : [project("real")])));
  showPage({}, "/proyectos?q=Mapa&compatibles=1&abiertos=1");
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getByRole("checkbox", { name: "Compatibles conmigo" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Con búsqueda abierta" })).toBeChecked();
  userEvent.clear(screen.getByRole("searchbox"));
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/compatibles?colaboradorId=persona-real&orden=recientes&abiertos=1&pagina=1&limite=${PROYECTOS_POR_PAGINA}` })));
  expect(screen.getByRole("checkbox", { name: "Compatibles conmigo" })).toBeChecked();
});

test("sin habilidades explica el motivo y no consulta compatibles ni muestra el catálogo como resultado", async () => {
  seleccionarPersona();
  axios.request.mockResolvedValue(response(person("persona-real", [])));
  showPage({}, "/proyectos?compatibles=1");
  expect(await screen.findByRole("link", { name: "Editar mis habilidades" })).toHaveAttribute("href", "/mi-perfil");
  expect(screen.getByText("0 proyectos para explorar")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request.mock.calls[0][0].url).toBe("colaboradores/persona-real");
});

test.each(["perfil", "compatibles"])("un fallo de %s reintenta la misma búsqueda sin recurrir al catálogo", async fallo => {
  seleccionarPersona();
  let fail = true;
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(
    fail && (fallo === "perfil" ? url.startsWith("colaboradores/") : url.startsWith("proyectos/compatibles"))
      ? { message: "Consulta no disponible" } : url.startsWith("colaboradores/") ? person() : [project("real")],
    fail && (fallo === "perfil" ? url.startsWith("colaboradores/") : url.startsWith("proyectos/compatibles")) ? 503 : 200,
  )));
  showPage({}, "/proyectos?q=Mapa&compatibles=1");
  expect(await screen.findByRole("alert")).toHaveTextContent("Consulta no disponible");
  expect(screen.queryByRole("article")).toBeNull();
  fail = false;
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("1 proyectos para explorar")).toBeInTheDocument();
  expect(axios.request.mock.calls.map(([config]) => config.url)).not.toContain(`proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`);
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/compatibles?colaboradorId=persona-real&q=Mapa&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
});

test.each([null, "colectivo"])("sin colaboradora activa ignora compatibles de la URL (actor %p)", async tipo => {
  useActor.mockReturnValue({ actor: tipo ? { id: "colectivo", tipo } : null, canManageProject: () => false });
  showPage({}, "/proyectos?compatibles=1");
  expect(await screen.findByText("1 proyectos para explorar")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox", { name: "Compatibles conmigo" })).toBeNull();
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request.mock.calls[0][0].url).toBe(`proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`);
});

test("cambiar de colaboradora cancela compatibles y descarta la respuesta de la anterior", async () => {
  seleccionarPersona();
  let resolve, oldSignal;
  axios.request.mockImplementation(({ url, signal }) => {
    if (url.startsWith("colaboradores/")) return Promise.resolve(response(person(url.split("/")[1])));
    if (url.includes("colaboradorId=persona-real")) {
      oldSignal = signal;
      return new Promise(done => { resolve = done; });
    }
    return Promise.resolve(response([project("nuevo", { titulo: "Proyecto del actor vigente" })]));
  });
  const view = showPage({}, "/proyectos?compatibles=1");
  await waitFor(() => expect(oldSignal).toBeDefined());
  seleccionarPersona("otra-persona");
  view.rerender(<MemoryRouter initialEntries={["/proyectos?compatibles=1"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ProjectsPage /></MemoryRouter>);
  expect(await screen.findByRole("link", { name: "Proyecto del actor vigente" })).toBeInTheDocument();
  expect(oldSignal.aborted).toBe(true);
  await act(async () => resolve(response([project("viejo", { titulo: "Resultado de otra persona" })])));
  expect(screen.queryByText("Resultado de otra persona")).toBeNull();
});

test.each(["otra-persona", null])("cambiar la sesión a %p cancela la evaluación general anterior", async siguiente => {
  seleccionarPersona();
  let resolve, oldSignal;
  axios.request.mockImplementation(({ url, signal }) => {
    if (url.includes("colaboradorId=persona-real")) {
      oldSignal = signal;
      return new Promise(done => { resolve = done; });
    }
    return Promise.resolve(response([project("vigente", { titulo: "Proyecto vigente" })]));
  });
  const view = showPage();
  await waitFor(() => expect(oldSignal).toBeDefined());
  if (siguiente) seleccionarPersona(siguiente);
  else useActor.mockReturnValue({ actor: null, isCollaborator: false, canManageProject: () => false });
  view.rerender(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ProjectsPage /></MemoryRouter>);
  await screen.findByRole("link", { name: "Proyecto vigente" });
  expect(oldSignal.aborted).toBe(true);
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({
    url: `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}${siguiente ? "&colaboradorId=otra-persona" : ""}`,
  }));
  if (!siguiente) expect(screen.queryByText("Coincidencia TOTAL")).toBeNull();
  await act(async () => resolve(response([project("anterior", { titulo: "Evaluación anterior" })])));
  expect(screen.queryByText("Evaluación anterior")).toBeNull();
});

const paginaDe = (numero, items, total, limite = PROYECTOS_POR_PAGINA) => ({ items, total, pagina: numero, limite, totalPaginas: Math.ceil(total / limite) });
const proyectosDePagina = numero => [project(`p${numero}-a`, { titulo: `Proyecto ${numero}A` }), project(`p${numero}-b`, { titulo: `Proyecto ${numero}B` })];
// Tres páginas completas, sea cual sea el tamaño de página.
const totalCatalogo = 3 * PROYECTOS_POR_PAGINA;
const catalogoPaginado = () => axios.request.mockImplementation(({ url }) => {
  const numero = Number(new URLSearchParams(url.split("?")[1]).get("pagina"));
  return Promise.resolve(response(paginaDe(numero, numero <= 3 ? proyectosDePagina(numero) : [], totalCatalogo)));
});

test("muestra el total del catálogo y navega entre páginas sin perder los filtros", async () => {
  catalogoPaginado();
  showPage({}, "/proyectos?modalidad=GRATUITA&orden=antiguos");
  expect(await screen.findByText(`${totalCatalogo} proyectos para explorar`)).toBeInTheDocument();
  const paginacion = screen.getByRole("navigation", { name: "Páginas de proyectos" });
  expect(within(paginacion).getByRole("button", { name: "Página 1" })).toHaveAttribute("aria-current", "page");
  expect(within(paginacion).getByRole("button", { name: "Página 3" })).toBeInTheDocument();

  userEvent.click(within(paginacion).getByRole("button", { name: /Siguiente/ }));
  expect(await screen.findByRole("link", { name: "Proyecto 2A" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Proyecto 1A" })).toBeNull();
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?modalidad=GRATUITA&orden=antiguos&pagina=2&limite=${PROYECTOS_POR_PAGINA}` }));
  expect(screen.getByRole("button", { name: "Página 2" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Proyecto 2A" })).toHaveAttribute("href", "/proyectos/p2-a");

  userEvent.click(screen.getByRole("button", { name: /Anterior/ }));
  expect(await screen.findByRole("link", { name: "Proyecto 1A" })).toBeInTheDocument();
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?modalidad=GRATUITA&orden=antiguos&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
});

test("la página de la URL se respeta al entrar y Buscar vuelve a la primera", async () => {
  catalogoPaginado();
  showPage({}, "/proyectos?pagina=3");
  expect(await screen.findByRole("link", { name: "Proyecto 3A" })).toBeInTheDocument();
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?orden=recientes&pagina=3&limite=${PROYECTOS_POR_PAGINA}` }));
  userEvent.type(screen.getByRole("searchbox"), "Mapa");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/buscador?q=Mapa&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` })));
  expect(await screen.findByRole("link", { name: "Proyecto 1A" })).toBeInTheDocument();
});

test("una página posterior a la última lleva a la última sin dejarla en el historial", async () => {
  catalogoPaginado();
  showPage({}, "/proyectos?pagina=9&orden=antiguos");
  expect(await screen.findByRole("link", { name: "Proyecto 3A" })).toBeInTheDocument();
  expect(screen.getByText(`${totalCatalogo} proyectos para explorar`)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Página 3" })).toHaveAttribute("aria-current", "page");
  expect(screen.queryByText(/No hay coincidencias|Todavía no hay proyectos/)).toBeNull();
  expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual([
    `proyectos?orden=antiguos&pagina=9&limite=${PROYECTOS_POR_PAGINA}`, `proyectos?orden=antiguos&pagina=3&limite=${PROYECTOS_POR_PAGINA}`,
  ]);
});

test("sin resultados una página alta muestra el vacío habitual sin redirigir", async () => {
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(paginaDe(Number(new URLSearchParams(url.split("?")[1]).get("pagina")), [], 0))));
  showPage({}, "/proyectos?pagina=4");
  expect(await screen.findByText("Todavía no hay proyectos publicados para explorar.")).toBeInTheDocument();
  expect(screen.getByText("0 proyectos para explorar")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test.each(["0", "-2", "abc"])("una página inválida en la URL (%s) consulta la primera", async valor => {
  showPage({}, `/proyectos?pagina=${valor}`);
  await screen.findByText("1 proyectos para explorar");
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
});

test("compatibles también se pagina y una sola página no muestra la navegación", async () => {
  seleccionarPersona();
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url.startsWith("colaboradores/") ? person() : [project("real")])));
  showPage({}, "/proyectos?compatibles=1&pagina=1");
  await screen.findByText("1 proyectos para explorar");
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos/compatibles?colaboradorId=persona-real&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
  expect(screen.queryByRole("navigation", { name: "Páginas de proyectos" })).toBeNull();
});

test("Mis proyectos no se pagina aunque la URL traiga una página", async () => {
  seleccionarColectivo();
  axios.request.mockResolvedValue(response([project("propio")]));
  showPage({ ownOnly: true }, "/mis-proyectos?pagina=2");
  await screen.findByText("1 proyectos de tu colectivo");
  expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual(["colectivos/colectivo-real/proyectos"]);
  expect(screen.queryByRole("navigation", { name: "Páginas de proyectos" })).toBeNull();
});

// Filtros inválidos en la URL (por ejemplo, editada a mano): se descartan en lugar de mostrar un error.
const UbicacionActual = () => <output data-testid="ubicacion">{useLocation().search}</output>;
const showPageConURL = entry =>
  render(
    <MemoryRouter initialEntries={[entry]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Toaster />
      <ProjectsPage />
      <UbicacionActual />
    </MemoryRouter>,
  );

test("una URL con filtros válidos no se reescribe ni avisa", async () => {
  // Sonner guarda los avisos en un store global entre tests: se mira la llamada, no el DOM.
  const aviso = jest.spyOn(sonner, "toast");
  showPageConURL("/proyectos?modalidad=GRATUITA&orden=antiguos&abiertos=1&pagina=2");
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getByTestId("ubicacion")).toHaveTextContent("?modalidad=GRATUITA&orden=antiguos&abiertos=1&pagina=2");
  expect(aviso).not.toHaveBeenCalled();
});

test("descarta filtros inválidos de la URL, consulta sin ellos, limpia la dirección y avisa", async () => {
  showPageConURL("/proyectos?habilidades=react&modalidad=PAGO&orden=raro&pagina=abc");
  await screen.findByText("1 proyectos para explorar");
  expect(axios.request).toHaveBeenCalledTimes(1);
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({ url: `proyectos?habilidades=react&orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` }));
  await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toBe("?habilidades=react"));
  expect(await screen.findByText("Ignoramos filtros que no son válidos.")).toBeInTheDocument();
  expect(screen.getByText("Revisá: Modalidad, Ordenar por, Página.")).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Modalidad" })).toHaveValue("");
  expect(screen.queryByText("Datos inválidos")).toBeNull();
});

test.each([
  ["modalidad=PAGO", "", ["Modalidad"]],
  ["modalidad=GRATUITA&modalidad=GRATUITA", "", ["Modalidad"]],
  ["orden=raro&q=mapa", "q=mapa", ["Ordenar por"]],
  ["pagina=2abc", "", ["Página"]],
  ["abiertos=si&compatibles=2", "", ["Con búsqueda abierta", "Compatibles conmigo"]],
  ["habilidades=react&habilidades=", "habilidades=react", ["Habilidades"]],
  ["q=mapa&habilidades=react&modalidad=GRATUITA&orden=recientes&abiertos=1&compatibles=0&pagina=3", "q=mapa&habilidades=react&modalidad=GRATUITA&orden=recientes&abiertos=1&compatibles=0&pagina=3", []],
])("limpiarFiltrosURL(%p)", (entrada, salida, descartados) => {
  expect(limpiarFiltrosURL(entrada)).toEqual({ search: salida, descartados });
});
