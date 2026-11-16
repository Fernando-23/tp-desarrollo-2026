import React from "react";
import axios from "axios";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import {
  proyectosService as proyectosMock,
  postulacionesService,
} from "../services/api";
import { proyectosService } from "../services/proyectos";
import ProjectsPage from "./ProjectsPage";
import ProjectDetailPage from "./ProjectDetailPage";
import ApplicationsPage from "./ApplicationsPage";
import PersonDetailPage from "./PersonDetailPage";
import CommunityPage from "./CommunityPage";
import { habilidadesService } from "../services/habilidades";
import { PROYECTOS_POR_PAGINA } from "./ProjectsPage";

jest.mock("axios", () => require("../testUtils/axiosMock").crearAxiosMock());
jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));

const project = (changes = {}) => ({
  id: "proyecto-real",
  versionHitos: 0,
  titulo: "Mapa solidario",
  descripcion: "Una red para organizar aportes en los barrios.",
  colectivo: "Red Sur",
  colectivoId: "colectivo-real",
  estado: "PUBLICADO",
  fechaAlta: "2026-01-01T00:00:00.000Z",
  fechaLimite: "2020-01-01T00:00:00.000Z",
  fechaCierre: null,
  busquedaAbierta: true,
  busquedaAbiertaHasta: null,
  enlaceCodigoFuente: "https://example.com/codigo",
  enlaceSistemaEnFuncionamiento: "https://example.com/app",
  perfiles: [
    {
      id: "perfil-real",
      nombre: "Desarrollo frontend",
      descripcion: "Interfaces para la comunidad",
      unidadCompromiso: "HORAS_MENSUALES",
      cantidadHoras: 8,
      modalidadesColaboracion: ["GRATUITA"],
      limiteColaboraciones: 3,
      cuposDisponibles: 1,
      habilidadesRequeridas: ["react"],
      habilidadesOpcionales: ["javascript"],
      coincidencia: { nivel: "TOTAL", cantidadRequeridas: 1, cantidadCoincidentes: 1, habilidadesFaltantes: [] },
      postulacionesAceptadas: [
        {
          id: "publica",
          estado: "ACEPTADA",
          personaId: "persona-publica",
          esAnonima: false,
          personaPublica: { id: "persona-publica", nombreFantasia: "Nube" },
        },
        { id: "anonima", estado: "ACEPTADA", personaId: null, esAnonima: true, personaPublica: null },
      ],
    },
  ],
  hitos: [
    {
      id: "inicial",
      fecha: "2026-01-15T00:00:00.000Z",
      descripcion: "Primera entrega",
      porcentajeConcrecion: 80,
    },
    {
      id: "actual",
      fecha: "2026-02-15T00:00:00.000Z",
      descripcion: "Reestimación del alcance",
      porcentajeConcrecion: 40,
    },
  ],
  porcentajeAvance: 40,
  ...changes,
});
const response = (data) => ({ status: 200, data });
const showPage = (entry = "/proyectos/proyecto-real") =>
  render(
    <MemoryRouter initialEntries={[entry]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/proyectos" element={<ProjectsPage />} />
        <Route path="/mis-proyectos" element={<ProjectsPage ownOnly />} />
        <Route path="/proyectos/:id" element={<ProjectDetailPage />} />
        <Route path="/proyectos/:id/avance" element={<ProjectDetailPage />} />
        <Route path="/mis-proyectos/:id" element={<ProjectDetailPage />} />
        <Route path="/mis-proyectos/:id/avance" element={<ProjectDetailPage />} />
        <Route path="/postulaciones" element={<ApplicationsPage />} />
        <Route path="/comunidad" element={<CommunityPage />} />
        <Route path="/comunidad/:id" element={<PersonDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );

const llamadasSinPostulacionesPropias = () =>
  axios.request.mock.calls.filter(([config]) => !(config.method === undefined && /^colaboradores\/[^/]+\/postulaciones$/.test(config.url)));

beforeEach(() => {
  jest.spyOn(habilidadesService, "listar").mockResolvedValue([]);
  useActor.mockReturnValue({
    actor: null,
    isOrganization: false,
    isCollaborator: false,
    canManageProject: () => false,
  });
  axios.request.mockReset().mockResolvedValue(response(project()));
});
afterEach(() => jest.restoreAllMocks());

test.each([null, "colectivo", "colaboradora"])(
  "muestra el detalle público para %p y ofrece edición solo al propietario sin modificar el mock",
  async (tipo) => {
    useActor.mockReturnValue({
      actor: tipo ? { tipo, id: "colectivo-real" } : null,
      isOrganization: tipo === "colectivo",
      isCollaborator: tipo === "colaboradora",
      canManageProject: () => tipo === "colectivo",
    });
    const spies = [
      jest.spyOn(proyectosMock, "obtener"),
      jest.spyOn(proyectosMock, "guardarPerfil"),
      jest.spyOn(proyectosMock, "eliminarPerfil"),
      jest.spyOn(proyectosMock, "cerrar"),
      jest.spyOn(postulacionesService, "listar"),
      jest.spyOn(postulacionesService, "crear"),
      jest.spyOn(postulacionesService, "baja"),
    ];
    showPage();

    expect(
      await screen.findByRole("heading", { name: "Mapa solidario", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Desarrollo frontend" }),
    ).toBeInTheDocument();
    expect(screen.getByText("8 horas mensuales")).toBeInTheDocument();
    expect(screen.getByText("1 cupo disponible")).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText("Javascript")).toBeInTheDocument();
    expect(screen.getByText("gratuita")).toBeInTheDocument();
    expect(screen.getByText("Búsqueda abierta")).toBeInTheDocument();
    expect(screen.getByText("Sin vencimiento")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nube" })).toHaveAttribute("href", "/comunidad/persona-publica");
    expect(screen.getByText("Participación anónima")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /perfil de participante/i }),
    ).toBeNull();
    if (tipo === "colectivo")
      expect(
        screen.getByRole("button", { name: "Editar proyecto" }),
      ).toBeInTheDocument();
    else if (tipo === "colaboradora")
      expect(screen.getByRole("button", { name: "Postularme" })).toBeInTheDocument();
    else expect(screen.queryByRole("button", { name: "Publicar en LinkedIn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publicar en LinkedIn" })).not.toBeInTheDocument();
    if (tipo === "colectivo") {
      expect(screen.getByRole("button", { name: "Compartir proyecto" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Buscar colaboradoras para Desarrollo frontend" })).toHaveAttribute("href", "/comunidad?proyecto=proyecto-real&perfil=perfil-real");
    } else {
      expect(screen.queryByRole("button", { name: "Compartir proyecto" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /Buscar colaboradoras/ })).not.toBeInTheDocument();
    }
    expect(
      screen.queryByRole("link", {
        name: /postular|postulaciones|compatibles/i,
      }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: /Repositorio de código/ }),
    ).toHaveAttribute("href", "https://example.com/codigo");
    // La colaboradora además consulta sus postulaciones para no ofrecer una repetida.
    expect(llamadasSinPostulacionesPropias()).toHaveLength(1);
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "proyectos/proyecto-real",
        signal: expect.anything(),
      }),
    );
    spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
  },
);

const seleccionarActor = (tipo = "colectivo", id = "colectivo-real") => {
  useActor.mockReturnValue({
    actor: { tipo, id },
    isOrganization: tipo === "colectivo",
    isCollaborator: tipo === "colaboradora",
    canManageProject: (value) =>
      tipo === "colectivo" && value.colectivoId === id,
  });
};

test("cada perfil ofrece su búsqueda en Comunidad con los IDs codificados", async () => {
  seleccionarActor();
  const value = project();
  value.perfiles.push({ ...value.perfiles[0], id: "perfil/datos &", nombre: "Análisis de datos" });
  axios.request.mockResolvedValue(response(value));
  showPage();
  expect(await screen.findByRole("link", { name: "Buscar colaboradoras para Desarrollo frontend" })).toHaveAttribute("href", "/comunidad?proyecto=proyecto-real&perfil=perfil-real");
  expect(screen.getByRole("link", { name: "Buscar colaboradoras para Análisis de datos" })).toHaveAttribute("href", "/comunidad?proyecto=proyecto-real&perfil=perfil%2Fdatos%20%26");
});

test("buscar desde el perfil preselecciona proyecto y perfil y consulta compatibles en Comunidad", async () => {
  seleccionarActor();
  const value = project();
  const compatiblePath = "proyectos/proyecto-real/perfiles/perfil-real/colaboradores-compatibles";
  axios.request.mockImplementation(({ url }) => {
    if (url === "proyectos/proyecto-real") return Promise.resolve(response(value));
    if (url === "colectivos/colectivo-real/proyectos") return Promise.resolve(response([value]));
    if (url === compatiblePath) return Promise.resolve(response([{
      id: "persona-compatible", nombreFantasia: "Yacaré", presentacion: "Interfaces comunitarias",
      habilidades: [{ codigo: "react", titulo: "React" }], aceptaMensajeriaInterna: true,
      coincidencia: { nivel: "TOTAL", cantidadRequeridas: 1, cantidadCoincidentes: 1,
        habilidadesCoincidentes: [{ codigo: "react", titulo: "React" }], habilidadesFaltantes: [],
        habilidadesOpcionalesCoincidentes: [], cantidadOpcionalesCoincidentes: 0 },
    }]));
    throw new Error(`Petición inesperada: ${url}`);
  });
  showPage();
  userEvent.click(await screen.findByRole("link", { name: "Buscar colaboradoras para Desarrollo frontend" }));
  expect(await screen.findByText("1 personas compatibles con el perfil")).toBeInTheDocument();
  expect(screen.getByLabelText("Proyecto")).toHaveValue("proyecto-real");
  expect(screen.getByLabelText("Perfil necesario")).toHaveValue("perfil-real");
  expect(screen.getByRole("link", { name: "Yacaré" })).toHaveAttribute("href", "/comunidad/persona-compatible?proyecto=proyecto-real&perfil=perfil-real");
  expect(axios.request.mock.calls.map(([config]) => config.url)).toEqual([
    "proyectos/proyecto-real", "colectivos/colectivo-real/proyectos", compatiblePath,
  ]);
});

test.each(["proyecto cerrado", "búsqueda del proyecto cerrada", "búsqueda del perfil cerrada", "cupo completo"])("permite buscar colaboradoras con %s", async caso => {
  seleccionarActor();
  const value = project();
  if (caso === "proyecto cerrado") value.estado = "CERRADO";
  if (caso === "búsqueda del proyecto cerrada") value.busquedaAbierta = false;
  if (caso === "búsqueda del perfil cerrada") value.perfiles[0].busquedaAbierta = false;
  if (caso === "cupo completo") value.perfiles[0].cuposDisponibles = 0;
  axios.request.mockResolvedValue(response(value));
  showPage();
  expect(await screen.findByRole("link", { name: "Buscar colaboradoras para Desarrollo frontend" })).toHaveAttribute("href", "/comunidad?proyecto=proyecto-real&perfil=perfil-real");
});

test("el nombre de perfil público permite navegar a la persona y las anónimas no tienen enlace", async () => {
  seleccionarActor("colaboradora", "persona-real");
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(url === "colaboradores/persona-publica" ? {
    id: "persona-publica", nombreFantasia: "Nube", nombre: "Nombre civil", apellido: "Apellido civil", presentacion: "Perfil público de prueba", habilidades: [], aceptaMensajeriaInterna: false,
  } : project())));
  showPage();
  const enlace = await screen.findByRole("link", { name: "Nube" });
  expect(enlace).toHaveAttribute("href", "/comunidad/persona-publica");
  expect(screen.getByText("Participación anónima").closest("a")).toBeNull();
  userEvent.click(enlace);
  expect(await screen.findByRole("heading", { name: "Nube", level: 1 })).toBeInTheDocument();
  expect(screen.getByText("Perfil público de prueba")).toBeInTheDocument();
  expect(screen.queryByText(/Nombre civil|Apellido civil/)).toBeNull();
});

test("el dueño guarda el historial por HTTP y la página recarga el avance confirmado", async () => {
  seleccionarActor();
  let actual = project({ versionHitos: 1, porcentajeAvance: 50, hitos: [
    { id: "a", descripcion: "Diseño completo", porcentajeConcrecion: 20, fecha: "2026-02-01T00:00:00.000Z" },
    { id: "b", descripcion: "Primera entrega", porcentajeConcrecion: 50, fecha: "2026-01-01T00:00:00.000Z" },
  ] });
  axios.request.mockImplementation(({ url, method, data }) => {
    if (url.endsWith("/hitos") && method === "PATCH") {
      actual = { ...actual, versionHitos: actual.versionHitos + 1, hitos: data.hitos.map(h => ({ ...h, fecha: actual.hitos.find(anterior => anterior.id === h.id).fecha })), porcentajeAvance: data.hitos.at(-1).porcentajeConcrecion };
    }
    return Promise.resolve(response(actual));
  });
  showPage("/proyectos/proyecto-real/avance");
  await screen.findByText("50% completado");
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  const segundo = screen.getByRole("group", { name: "Hito 2" });
  fireEvent.change(within(segundo).getByRole("textbox", { name: "Porcentaje de concreción (%)" }), { target: { value: "80" } });
  expect(screen.getByText("50% completado")).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Hitos actualizados.")).toBeInTheDocument();
  await screen.findByText("80% completado");
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "80");
  expect(axios.request.mock.calls.filter(([config]) => config.method === "PATCH")).toHaveLength(1);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({ url: "proyectos/proyecto-real/hitos", method: "PATCH", data: {
    versionHitos: 1, hitos: [{ id: "a", descripcion: "Diseño completo", porcentajeConcrecion: 20 }, { id: "b", descripcion: "Primera entrega", porcentajeConcrecion: 80 }],
  } }));
  expect(within(screen.getByRole("list")).getAllByRole("listitem")[0]).toHaveTextContent("Diseño completo");
});

test("una participación pública antigua sin nombre de perfil ofrece Ver perfil", async () => {
  const value = project();
  value.perfiles[0].postulacionesAceptadas[0].personaPublica.nombreFantasia = null;
  axios.request.mockResolvedValue(response(value));
  showPage();
  expect(await screen.findByRole("link", { name: "Ver perfil" })).toHaveAttribute("href", "/comunidad/persona-publica");
  expect(screen.queryByText(/Participante ·/)).toBeNull();
});

const pendiente = (anonymous = false) => ({
  id: "postulacion-enviada", personaId: anonymous ? null : "persona-real",
  proyectoId: "proyecto-real", perfilId: "perfil-real", esAnonima: anonymous,
  estado: "PENDIENTE", fechaPostulacion: "2026-11-12T12:00:00Z",
  fechaRevision: null, fechaBaja: null, origenBaja: null,
});

test("conserva texto, compatibilidad y apertura al visitar detalle, avance y volver", async () => {
  seleccionarActor("colaboradora", "persona-real");
  const compatible = project();
  compatible.perfiles = compatible.perfiles.map(perfil => ({ ...perfil, coincidencia: {
    nivel: "TOTAL", cantidadRequeridas: 1, cantidadCoincidentes: 1, habilidadesFaltantes: [],
  } }));
  axios.request.mockImplementation(({ url }) => Promise.resolve(response(
    url === "colaboradores/persona-real" ? { id: "persona-real", habilidades: [{ codigo: "react", titulo: "React" }], aceptaMensajeriaInterna: false }
      : url.startsWith("proyectos/compatibles") ? [compatible] : project(),
  )));
  const entry = "/proyectos?q=Mapa&compatibles=1&abiertos=1&habilidades=react&modalidad=GRATUITA&orden=antiguos";
  showPage(entry);
  await screen.findByText("1 proyectos para explorar");
  userEvent.type(screen.getByRole("searchbox"), " sin aplicar");
  userEvent.click(await screen.findByRole("link", { name: "Mapa solidario" }));
  await screen.findByRole("heading", { name: "Mapa solidario", level: 1 });
  userEvent.click(screen.getByRole("link", { name: "Avance y resultados" }));
  await screen.findByText("40% completado");
  const back = screen.getByRole("link", { name: "← Explorar proyectos" });
  expect(back).toHaveAttribute("href", entry);
  userEvent.click(back);
  await screen.findByText("1 proyectos para explorar");
  expect(screen.getByRole("searchbox")).toHaveValue("Mapa");
  expect(screen.getByRole("checkbox", { name: "Compatibles conmigo" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Con búsqueda abierta" })).toBeChecked();
  expect(screen.getByRole("combobox", { name: "Modalidad" })).toHaveValue("GRATUITA");
  expect(screen.getByRole("combobox", { name: "Ordenar por" })).toHaveValue("antiguos");
  expect(screen.getByText("Coincidencia TOTAL")).toBeInTheDocument();
  expect(axios.request.mock.calls.filter(([config]) => config.url === `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`)).toHaveLength(0);
});

test.each([false, true])("envía una postulación con anonimato %s y permite verla PENDIENTE en Mis postulaciones", async anonymous => {
  seleccionarActor("colaboradora", "persona-real");
  const applications = [];
  axios.request.mockImplementation(({ url, method, data }) => {
    if (method === "POST") {
      const created = pendiente(data.esAnonima);
      applications.push(created);
      return Promise.resolve({ status: 201, data: created });
    }
    return Promise.resolve(response(url.endsWith("/postulaciones") ? applications : url === `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` ? [project()] : project()));
  });
  showPage();
  userEvent.click(await screen.findByRole("button", { name: "Postularme" }));
  const form = screen.getByRole("form", { name: "Postularme a Desarrollo frontend" });
  userEvent.selectOptions(within(form).getByLabelText(/contribución sea anónima/), String(anonymous));
  expect(within(form).getByText(/el colectivo podrá ver tu identidad/)).toBeInTheDocument();
  expect(axios.request.mock.calls.filter(([config]) => config.method === "POST")).toHaveLength(0);
  userEvent.click(within(form).getByRole("button", { name: "Confirmar postulación" }));
  expect(await screen.findByText(/Tu postulación fue enviada/)).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith({
    url: "colaboradores/persona-real/postulaciones", method: "POST",
    data: { proyectoId: "proyecto-real", perfilId: "perfil-real", esAnonima: anonymous },
    headers: { "Content-Type": "application/json" },
  });
  userEvent.click(screen.getByRole("link", { name: "Ver Mis postulaciones" }));
  const record = await screen.findByText(/Enviada el/);
  expect(record).toHaveTextContent(anonymous ? "Participación anónima" : "Participación pública");
  expect(within(record.closest("article")).getByText("Pendiente")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Mis postulaciones" })).toBeInTheDocument();
});

test.each([
  { busquedaAbierta: false },
  { busquedaAbiertaHasta: "2020-01-01T00:00:00Z" },
  { estado: "CERRADO" },
])("explica que no recibe postulaciones con búsqueda cerrada: %p", async changes => {
  seleccionarActor("colaboradora", "persona-real");
  axios.request.mockResolvedValue(response(project(changes)));
  showPage();
  expect(await screen.findByText(/No se reciben nuevas postulaciones/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Postularme" })).toBeNull();
});

test("permite cancelar sin enviar, descarta el anonimato elegido y admite postular con el cupo completo", async () => {
  seleccionarActor("colaboradora", "persona-real");
  const value = project();
  value.perfiles[0].limiteColaboraciones = 2;
  value.perfiles[0].cuposDisponibles = 0;
  axios.request.mockResolvedValue(response(value));
  showPage();
  userEvent.click(await screen.findByRole("button", { name: "Postularme" }));
  userEvent.selectOptions(screen.getByLabelText(/contribución sea anónima/), "true");
  expect(screen.getByText("0 cupos disponibles")).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("form")).toBeNull();
  expect(llamadasSinPostulacionesPropias()).toHaveLength(1);
  userEvent.click(screen.getByRole("button", { name: "Postularme" }));
  expect(screen.getByLabelText(/contribución sea anónima/)).toHaveValue("false");
});

test.each([
  "Para postularte necesitás al menos una de las habilidades requeridas del perfil",
  "La búsqueda de postulaciones del proyecto no está abierta",
])("conserva la elección y muestra el conflicto del servidor: %s", async message => {
  seleccionarActor("colaboradora", "persona-real");
  axios.request.mockImplementation(({ method }) => method === "POST"
    ? Promise.reject({ response: { status: 409, data: { message } } })
    : Promise.resolve(response(project())));
  showPage();
  userEvent.click(await screen.findByRole("button", { name: "Postularme" }));
  userEvent.selectOptions(screen.getByLabelText(/contribución sea anónima/), "true");
  userEvent.click(screen.getByRole("button", { name: "Confirmar postulación" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByLabelText(/contribución sea anónima/)).toHaveValue("true");
  expect(screen.queryByText(/Tu postulación fue enviada/)).toBeNull();
  expect(screen.getByRole("button", { name: "Confirmar postulación" })).toBeDisabled();
});

test("bloquea doble envío y descarta una respuesta exitosa después de cambiar de actor", async () => {
  seleccionarActor("colaboradora", "persona-real");
  let resolve;
  axios.request.mockImplementation(({ method }) => method === "POST"
    ? new Promise(done => { resolve = done; })
    : Promise.resolve(response(project())));
  const view = showPage();
  userEvent.click(await screen.findByRole("button", { name: "Postularme" }));
  const form = screen.getByRole("form");
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  expect(axios.request.mock.calls.filter(([config]) => config.method === "POST")).toHaveLength(1);
  seleccionarActor("colaboradora", "otra-persona");
  view.rerender(<MemoryRouter initialEntries={["/proyectos/proyecto-real"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Routes><Route path="/proyectos/:id" element={<ProjectDetailPage />} /></Routes>
  </MemoryRouter>);
  await act(async () => resolve({ status: 201, data: pendiente() }));
  expect(screen.queryByText(/Tu postulación fue enviada/)).toBeNull();
  expect(screen.getByRole("button", { name: "Postularme" })).toBeInTheDocument();
});

test("envía al perfil seleccionado sin compartir el borrador con otros perfiles", async () => {
  seleccionarActor("colaboradora", "persona-real");
  const value = project();
  value.perfiles.push({ ...value.perfiles[0], id: "otro-perfil", nombre: "Testing" });
  axios.request.mockImplementation(({ method, data }) => Promise.resolve(method === "POST"
    ? { status: 201, data: { ...pendiente(), perfilId: data.perfilId, esAnonima: data.esAnonima } }
    : response(value)));
  showPage();
  const buttons = await screen.findAllByRole("button", { name: "Postularme" });
  userEvent.click(buttons[1]);
  userEvent.click(within(screen.getByRole("form", { name: "Postularme a Testing" })).getByRole("button", { name: "Confirmar postulación" }));
  await screen.findByText(/Tu postulación fue enviada/);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    data: { proyectoId: "proyecto-real", perfilId: "otro-perfil", esAnonima: false },
  }));
  expect(screen.getByRole("button", { name: "Postularme" })).toBeInTheDocument();
});

test.each(["/proyectos", "/mis-proyectos"])(
  "ofrece edición al propietario llegando desde %s",
  async (entry) => {
    seleccionarActor();
    const listadoMock = jest.spyOn(proyectosMock, "listar");
    axios.request.mockImplementation(({ url }) =>
      Promise.resolve(
        response(
          url === `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` || url === "colectivos/colectivo-real/proyectos"
            ? [project()]
            : project(),
        ),
      ),
    );
    showPage(entry);
    userEvent.click(
      await screen.findByRole("link", { name: "Mapa solidario" }),
    );
    expect(
      await screen.findByRole("button", { name: "Editar proyecto" }),
    ).toBeInTheDocument();
    userEvent.click(screen.getByRole("link", { name: "Avance y resultados" }));
    expect(await screen.findByText("40% completado")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Editar proyecto" }),
    ).toBeInTheDocument();
    expect(listadoMock).not.toHaveBeenCalled();
  },
);

test.each([
  ["colectivo", "otro-colectivo"],
  ["colaboradora", "colectivo-real"],
])("no ofrece edición para el actor %s/%s", async (tipo, id) => {
  seleccionarActor(tipo, id);
  showPage();
  await screen.findByRole("heading", { level: 1, name: "Mapa solidario" });
  expect(screen.queryByRole("button", { name: "Editar proyecto" })).toBeNull();
  expect(screen.queryByRole("link", { name: /Buscar colaboradoras/ })).not.toBeInTheDocument();
});

test("guarda solo los campos cambiados por HTTP y recarga el detalle conservando el avance", async () => {
  seleccionarActor();
  let value = project();
  axios.request.mockImplementation(({ method, data }) => {
    if (method === "PATCH") value = { ...value, ...data };
    return Promise.resolve(response(value));
  });
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Editar proyecto" }),
  );
  const form = screen.getByRole("form", { name: "Editar proyecto" });
  expect(within(form).getByLabelText(/Descripción/)).toHaveValue(
    value.descripcion,
  );
  expect(within(form).getByLabelText(/Enlace al sistema/)).toHaveValue(
    value.enlaceSistemaEnFuncionamiento,
  );
  const title = within(form).getByLabelText(/Título/);
  userEvent.clear(title);
  userEvent.type(title, "Mapa actualizado");
  const link = within(form).getByLabelText(/Enlace al código fuente/);
  userEvent.clear(link);
  userEvent.type(link, "https://example.org/nuevo");
  userEvent.click(
    within(form).getByRole("button", { name: "Guardar cambios" }),
  );

  expect(
    await screen.findByRole("heading", { level: 1, name: "Mapa actualizado" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Proyecto actualizado.")).toBeInTheDocument();
  expect(screen.queryByRole("form")).toBeNull();
  expect(axios.request).toHaveBeenCalledWith({
    url: "proyectos/proyecto-real",
    method: "PATCH",
    data: {
      titulo: "Mapa actualizado",
      enlaceCodigoFuente: "https://example.org/nuevo",
    },
    headers: { "Content-Type": "application/json" },
  });
  expect(axios.request).toHaveBeenCalledTimes(3);
  expect(
    screen.getByRole("link", { name: /Repositorio de código/ }),
  ).toHaveAttribute("href", "https://example.org/nuevo");
  userEvent.click(screen.getByRole("link", { name: "Avance y resultados" }));
  expect(await screen.findByText("40% completado")).toBeInTheDocument();
  expect(screen.getByText("Primera entrega")).toBeInTheDocument();
});

test("cancelar descarta el borrador sin escrituras y no permite guardar sin cambios", async () => {
  seleccionarActor();
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Editar proyecto" }),
  );
  expect(
    screen.getByRole("button", { name: "Guardar cambios" }),
  ).toBeDisabled();
  userEvent.type(screen.getByLabelText(/Título/), " borrador");
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("form")).toBeNull();
  userEvent.click(screen.getByRole("button", { name: "Editar proyecto" }));
  expect(screen.getByLabelText(/Título/)).toHaveValue("Mapa solidario");
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("mantiene el borrador y muestra errores por campo del backend", async () => {
  seleccionarActor();
  axios.request.mockImplementation(({ method }) =>
    method === "PATCH"
      ? Promise.reject({
          response: {
            status: 400,
            data: {
              message: "Datos inválidos",
              errores: [
                {
                  campo: "titulo",
                  mensaje: "El título debe tener al menos 3 caracteres",
                },
              ],
            },
          },
        })
      : Promise.resolve(response(project())),
  );
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Editar proyecto" }),
  );
  fireEvent.change(screen.getByLabelText(/Título/), {
    target: { value: "ab" },
  });
  fireEvent.submit(screen.getByRole("form"));
  expect(await screen.findByText("Datos inválidos")).toBeInTheDocument();
  expect(
    screen.getByText("Título: El título debe tener al menos 3 caracteres"),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/Título/)).toHaveValue("ab");
  expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  expect(
    screen.getByRole("heading", { level: 1, name: "Mapa solidario" }),
  ).toBeInTheDocument();
});

test("evita doble envío y no actualiza otra vista si el guardado termina después de navegar", async () => {
  seleccionarActor();
  let resolve;
  axios.request.mockImplementation(({ method }) =>
    method === "PATCH"
      ? new Promise((done) => {
          resolve = done;
        })
      : Promise.resolve(response(project())),
  );
  const view = showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Editar proyecto" }),
  );
  userEvent.type(screen.getByLabelText(/Título/), " nuevo");
  const button = screen.getByRole("button", { name: "Guardar cambios" });
  userEvent.click(button);
  userEvent.click(button);
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  expect(
    axios.request.mock.calls.filter(([config]) => config.method === "PATCH"),
  ).toHaveLength(1);
  view.unmount();
  axios.request.mockResolvedValue(
    response(project({ id: "otro", titulo: "Otro proyecto" })),
  );
  showPage("/proyectos/otro");
  await screen.findByRole("heading", { level: 1, name: "Otro proyecto" });
  const calls = axios.request.mock.calls.length;
  await act(async () => resolve(response(project({ titulo: "Mapa nuevo" }))));
  expect(screen.queryByText("Proyecto actualizado.")).toBeNull();
  expect(axios.request).toHaveBeenCalledTimes(calls);
});

test("el servicio de actualización codifica el ID y no envía la identidad en headers", async () => {
  await proyectosService.actualizar("un/id", { titulo: "Otro título" });
  expect(axios.request).toHaveBeenCalledWith({
    url: "proyectos/un%2Fid",
    method: "PATCH",
    data: { titulo: "Otro título" },
    headers: { "Content-Type": "application/json" },
  });
});

test("navega desde el catálogo real al detalle, avance y vuelta sin inventar datos", async () => {
  axios.request.mockImplementation(({ url }) =>
    Promise.resolve(response(url === `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}` ? [project()] : project())),
  );
  showPage("/proyectos");
  userEvent.click(await screen.findByRole("link", { name: "Mapa solidario" }));
  expect(
    await screen.findByRole("heading", { level: 1, name: "Mapa solidario" }),
  ).toBeInTheDocument();
  userEvent.click(screen.getByRole("link", { name: "Avance y resultados" }));
  expect(await screen.findByText("40% completado")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Avance y resultados" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "40");
  expect(screen.getByText(/80% de concreción/)).toBeInTheDocument();
  expect(screen.getByText(/40% de concreción/)).toBeInTheDocument();
  const history = screen.getByRole("list");
  expect(
    within(history)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toEqual([
    expect.stringContaining("Primera entrega"),
    expect.stringContaining("Reestimación del alcance"),
  ]);
  expect(history.querySelector("time")).toHaveAttribute(
    "dateTime",
    "2026-01-15T00:00:00.000Z",
  );
  expect(screen.getByRole("link", { name: /Ver repositorio/ })).toHaveAttribute(
    "href",
    "https://example.com/codigo",
  );
  userEvent.click(screen.getByRole("link", { name: "Sobre el proyecto" }));
  expect(
    await screen.findByRole("heading", { name: "Desarrollo frontend" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("carga directamente avance sin hitos ni porcentaje, incluso para un proyecto cerrado", async () => {
  axios.request.mockResolvedValue(
    response(
      project({
        estado: "CERRADO",
        fechaCierre: "2026-03-01T00:00:00.000Z",
        hitos: [],
        porcentajeAvance: null,
      }),
    ),
  );
  showPage("/proyectos/proyecto-real/avance");
  expect(
    await screen.findByText("Sin avances registrados."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.queryByText(/100%|0% completado/)).toBeNull();
  expect(screen.getByText("Proyecto cerrado")).toBeInTheDocument();
  expect(screen.getByText("Fecha de cierre")).toBeInTheDocument();
});

test("muestra cero explícito como avance registrado", async () => {
  axios.request.mockResolvedValue(
    response(
      project({
        porcentajeAvance: 0,
        hitos: [
          {
            id: "cero",
            fecha: "2026-01-01T00:00:00.000Z",
            descripcion: "Inicio",
            porcentajeConcrecion: 0,
          },
        ],
      }),
    ),
  );
  showPage("/proyectos/proyecto-real/avance");
  expect(await screen.findByText("0% completado")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0");
});

test("admite un proyecto sin perfiles y distingue búsqueda vencida de fecha límite", async () => {
  axios.request.mockResolvedValue(
    response(
      project({
        perfiles: [],
        busquedaAbiertaHasta: "2020-01-01T00:00:00.000Z",
      }),
    ),
  );
  showPage();
  expect(
    await screen.findByText("El equipo se está definiendo"),
  ).toBeInTheDocument();
  expect(screen.getByText("Búsqueda cerrada")).toBeInTheDocument();
});

test("admite un perfil sin ocupantes, sin habilidades opcionales y sin cupo límite", async () => {
  const value = project();
  value.perfiles[0] = {
    ...value.perfiles[0],
    habilidadesOpcionales: [],
    postulacionesAceptadas: [],
    limiteColaboraciones: null,
    cuposDisponibles: null,
  };
  axios.request.mockResolvedValue(response(value));
  showPage();
  expect(
    await screen.findByText("Cupos sin límite"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("El equipo todavía está por formarse."),
  ).toBeInTheDocument();
  expect(screen.queryByText("También suma")).toBeNull();
});

test("presenta 404 y permite reintentar sin buscar el ID en el mock", async () => {
  const mock = jest.spyOn(proyectosMock, "obtener");
  axios.request.mockRejectedValueOnce({
    response: { status: 404, data: { message: "Proyecto no encontrado" } },
  });
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Proyecto no encontrado",
  );
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByRole("heading", { name: "Mapa solidario", level: 1 }),
  ).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(2);
  expect(mock).not.toHaveBeenCalled();
});

test("rechaza un detalle incompleto en vez de renderizar datos inventados", async () => {
  axios.request.mockResolvedValue(
    response({ id: "proyecto-real", perfiles: [] }),
  );
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El servidor no devolvió un detalle de proyecto válido.",
  );
});

test("cancela la carga al cambiar de proyecto y descarta una respuesta tardía", async () => {
  let resolve;
  axios.request.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const view = showPage();
  expect(screen.getByRole("status")).toHaveTextContent("Cargando información");
  await waitFor(() => expect(axios.request).toHaveBeenCalledTimes(1));
  const signal = axios.request.mock.calls[0][0].signal;
  view.unmount();
  expect(signal.aborted).toBe(true);
  axios.request.mockResolvedValue(
    response(project({ titulo: "Otro proyecto" })),
  );
  showPage("/proyectos/otro");
  expect(
    await screen.findByRole("heading", { level: 1, name: "Otro proyecto" }),
  ).toBeInTheDocument();
  await act(async () => resolve(response(project())));
  expect(
    screen.queryByRole("heading", { level: 1, name: "Mapa solidario" }),
  ).toBeNull();
});

test("el servicio codifica el ID y propaga la señal al cliente común", async () => {
  const signal = new AbortController().signal;
  await proyectosService.obtener("un/id?especial", signal);
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: "proyectos/un%2Fid%3Fespecial", signal }),
  );
});

test("un proyecto sin enlaces permite editar solo el título y agregar un enlace después", async () => {
  seleccionarActor();
  let value = project({
    enlaceCodigoFuente: null,
    enlaceSistemaEnFuncionamiento: null,
  });
  axios.request.mockImplementation(({ method, data }) => {
    if (method === "PATCH") value = { ...value, ...data };
    return Promise.resolve(response(value));
  });
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Editar proyecto" }),
  );
  expect(screen.getByText("Repositorio no disponible")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect(
    screen.getByText("Sistema en producción no disponible"),
  ).toHaveClass("is-unavailable");
  let form = screen.getByRole("form", { name: "Editar proyecto" });
  expect(
    within(form).getByRole("button", { name: "Guardar cambios" }),
  ).toBeDisabled();
  expect(
    within(form).getByLabelText(/Enlace al código fuente/),
  ).not.toBeRequired();
  expect(within(form).getByLabelText(/Enlace al sistema/)).not.toBeRequired();
  userEvent.clear(within(form).getByLabelText(/Título/));
  userEvent.type(within(form).getByLabelText(/Título/), "Título sin enlaces");
  userEvent.click(
    within(form).getByRole("button", { name: "Guardar cambios" }),
  );
  await screen.findByRole("heading", { level: 1, name: "Título sin enlaces" });
  expect(
    axios.request.mock.calls.find(([config]) => config.method === "PATCH")[0]
      .data,
  ).toEqual({ titulo: "Título sin enlaces" });
  userEvent.click(screen.getByRole("button", { name: "Editar proyecto" }));
  form = screen.getByRole("form", { name: "Editar proyecto" });
  userEvent.type(
    within(form).getByLabelText(/Enlace al código fuente/),
    "https://example.com/nuevo",
  );
  userEvent.click(
    within(form).getByRole("button", { name: "Guardar cambios" }),
  );
  expect(
    await screen.findByRole("link", { name: /Repositorio de código/ }),
  ).toHaveAttribute("href", "https://example.com/nuevo");
});

test("crear un perfil desde el detalle persiste y recarga el proyecto con su nuevo rol", async () => {
  seleccionarActor();
  jest.spyOn(habilidadesService, "listar").mockResolvedValue([{ codigo: "react", titulo: "React" }]);
  let actual = project();
  axios.request.mockImplementation(({ url, method, data }) => {
    if (url === "proyectos/proyecto-real/perfiles" && method === "POST") {
      const perfil = { ...data, id: "perfil-nuevo", cuposDisponibles: null, postulacionesAceptadas: [] };
      actual = { ...actual, perfiles: [...actual.perfiles, perfil] };
      return Promise.resolve({ status: 201, data: { ...perfil, proyectoId: actual.id } });
    }
    return Promise.resolve(response(actual));
  });
  showPage();
  userEvent.click(await screen.findByRole("button", { name: "Agregar perfil" }));
  const form = await screen.findByRole("form", { name: "Agregar perfil" });
  userEvent.type(within(form).getByLabelText(/Nombre del rol/), "Tester nuevo");
  userEvent.type(within(form).getByLabelText(/Descripción del rol/), "Pruebas de la aplicación");
  userEvent.click(within(form).getByText("Seleccionar habilidades"));
  userEvent.click(within(form).getByRole("checkbox", { name: "React" }));
  userEvent.click(within(form).getByRole("button", { name: "Guardar perfil" }));
  expect(await screen.findByText("Perfil creado.")).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Tester nuevo" })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("form", { name: "Agregar perfil" })).toBeNull());
  expect(axios.request.mock.calls.filter(([config]) => config.url === "proyectos/proyecto-real" && (config.method ?? "GET") === "GET")).toHaveLength(2);
});
