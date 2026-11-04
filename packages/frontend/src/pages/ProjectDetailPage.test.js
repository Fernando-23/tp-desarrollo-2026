import React from "react";
import axios from "axios";
import { act, render, screen, waitFor, within } from "@testing-library/react";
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

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));
jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));

const project = (changes = {}) => ({
  id: "proyecto-real",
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
      habilidadesRequeridas: ["react"],
      habilidadesOpcionales: ["javascript"],
      postulacionesAceptadas: [
        {
          id: "publica",
          estado: "ACEPTADA",
          personaId: "persona-publica",
          esAnonima: false,
        },
        { id: "anonima", estado: "ACEPTADA", personaId: null, esAnonima: true },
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
    <MemoryRouter
      initialEntries={[entry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/proyectos" element={<ProjectsPage />} />
        <Route path="/proyectos/:id" element={<ProjectDetailPage />} />
        <Route path="/proyectos/:id/avance" element={<ProjectDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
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
  "muestra el detalle público de solo lectura para %p sin consultar ni modificar el mock",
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
    expect(screen.getByText("2 / 3 ocupantes")).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText("Javascript")).toBeInTheDocument();
    expect(screen.getByText("gratuita")).toBeInTheDocument();
    expect(screen.getByText("Búsqueda abierta")).toBeInTheDocument();
    expect(screen.getByText("Sin vencimiento")).toBeInTheDocument();
    expect(screen.getByText("Participante · persona-")).toBeInTheDocument();
    expect(screen.getByText("Participación anónima")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /perfil de participante/i }),
    ).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(
      screen.queryByRole("link", {
        name: /postular|postulaciones|compatibles/i,
      }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: /Repositorio de código/ }),
    ).toHaveAttribute("href", "https://example.com/codigo");
    expect(axios.request).toHaveBeenCalledTimes(1);
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "proyectos/proyecto-real",
        signal: expect.anything(),
      }),
    );
    spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
  },
);

test("navega desde el catálogo real al detalle, avance y vuelta sin inventar datos", async () => {
  axios.request.mockImplementation(({ url }) =>
    Promise.resolve(response(url === "proyectos" ? [project()] : project())),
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
  };
  axios.request.mockResolvedValue(response(value));
  showPage();
  expect(
    await screen.findByText("0 / sin límite ocupantes"),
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
