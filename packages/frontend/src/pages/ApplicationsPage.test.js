import React from "react";
import axios from "axios";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import {
  postulacionesService as postulacionesMock,
  proyectosService as proyectosMock,
  colaboradoresService,
} from "../services/api";
import ApplicationsPage from "./ApplicationsPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const org = { id: "colectivo-propio", tipo: "colectivo" };
const basePath = `colectivos/${org.id}/postulaciones`;
const projectPath = `colectivos/${org.id}/proyectos`;
const person = {
  id: "persona-real",
  nombre: "Identidad privada",
  apellido: "Reservada",
  nombreFantasia: "Alias privado",
  pronombres: ["ella"],
  presentacion: "Presentación privada de la candidata.",
  aceptaMensajeriaInterna: false,
  cuentas: [{ tipo: "GITHUB", nombreUsuario: "cuenta-privada" }],
  mediosDeContacto: [
    { id: "email-real", tipo: "EMAIL", valor: "privado@example.org" },
  ],
};
let applications, projects;
const response = (data, status = 200) => ({
  status,
  data: JSON.parse(JSON.stringify(data)),
});
const urls = () => axios.request.mock.calls.map(([config]) => config.url);
function setState(application, estado) {
  Object.assign(application, {
    estado,
    personaId: estado === "ACEPTADA" ? person.id : null,
    personaColaboradora: estado === "ACEPTADA" ? person : null,
    ...(estado === "BAJA"
      ? { fechaBaja: "2026-11-05T12:00:00Z", origenBaja: "COLECTIVO" }
      : { fechaRevision: "2026-11-05T11:00:00Z" }),
  });
}
function defaultRequest({ url, method }) {
  if (url === basePath) return Promise.resolve(response(applications));
  if (url === projectPath) {
    const data = projects.map((project) => ({
      ...project,
      perfiles: project.perfiles.map((profile) => ({
        ...profile,
        postulacionesAceptadas: applications.filter(
          (p) =>
            p.proyectoId === project.id &&
            p.perfilId === profile.id &&
            p.estado === "ACEPTADA",
        ),
      })),
    }));
    return Promise.resolve(response(data));
  }
  const application = applications.find((p) =>
    url.startsWith(`${basePath}/${p.id}/`),
  );
  if (method === "PATCH" && application) {
    const operation = url.split("/").pop();
    setState(
      application,
      { aceptacion: "ACEPTADA", rechazo: "RECHAZADA", baja: "BAJA" }[operation],
    );
    return Promise.resolve(response(application));
  }
  throw new Error(`Petición inesperada: ${method} ${url}`);
}
function showPage(initialEntry = "/postulaciones") {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ApplicationsPage />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  useActor.mockReturnValue({ actor: org });
  projects = [
    {
      id: "proyecto-real",
      colectivoId: org.id,
      titulo: "Proyecto de evaluación",
      perfiles: [
        {
          id: "perfil-real",
          nombre: "Desarrollo frontend",
          habilidadesRequeridas: ["react", "javascript"],
          limiteColaboraciones: 3,
          postulacionesAceptadas: [],
        },
      ],
    },
  ];
  applications = [
    {
      id: "solicitud-real",
      proyectoId: projects[0].id,
      perfilId: projects[0].perfiles[0].id,
      estado: "PENDIENTE",
      esAnonima: false,
      fechaPostulacion: "2026-11-04T10:00:00Z",
      fechaRevision: null,
      fechaBaja: null,
      origenBaja: null,
      personaId: null,
      personaColaboradora: null,
      resumenEvaluacion: {
        habilidades: [
          { codigo: "javascript", titulo: "JavaScript" },
          { codigo: "react", titulo: "React" },
          { codigo: "python", titulo: "Python" },
        ],
      },
    },
  ];
  axios.request.mockImplementation(defaultRequest);
});
afterEach(() => jest.restoreAllMocks());

test.each([false, true])(
  "evalúa sin identidad, acepta por HTTP y permite la baja individual (anónima: %s)",
  async (anonymous) => {
    applications[0].esAnonima = anonymous;
    const mockList = jest.spyOn(postulacionesMock, "listar");
    const mockProjects = jest.spyOn(proyectosMock, "listar");
    const readPerson = jest.spyOn(colaboradoresService, "obtener");
    showPage();
    expect(
      await screen.findByText("Cumple 2 de 2 habilidades requeridas."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Cupo del rol: 0 de 3 ocupados"),
    ).toBeInTheDocument();
    expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
    userEvent.click(
      screen.getByRole("button", { name: "Aceptar postulación" }),
    );
    expect(
      await screen.findByText("Cupo del rol: 1 de 3 ocupado"),
    ).toBeInTheDocument();
    userEvent.click(screen.getByText("Ver datos y contactos de Alias privado"));
    expect(screen.getByText("Identidad privada Reservada")).toBeVisible();
    expect(screen.getByText("privado@example.org")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver perfil" })).toHaveAttribute(
      "href",
      `/comunidad/${person.id}`,
    );
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `${basePath}/solicitud-real/aceptacion`,
        method: "PATCH",
      }),
    );
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
    userEvent.click(
      screen.getByRole("button", { name: "Dar de baja de este perfil" }),
    );
    expect(
      await screen.findByText("Cupo del rol: 0 de 3 ocupados"),
    ).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining("Desarrollo frontend"),
    );
    expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `${basePath}/solicitud-real/baja`,
        method: "PATCH",
      }),
    );
    expect(
      axios.request.mock.calls
        .filter(([config]) => config.method === "PATCH")
        .every(([config]) => config.data === undefined),
    ).toBe(true);
    expect(urls().every((url) => url.startsWith(`colectivos/${org.id}/`))).toBe(
      true,
    );
    expect(mockList).not.toHaveBeenCalled();
    expect(mockProjects).not.toHaveBeenCalled();
    expect(readPerson).not.toHaveBeenCalled();
  },
);

test("la baja de un perfil conserva la otra aceptación, su cupo y contactos", async () => {
  projects[0].perfiles.push({
    ...projects[0].perfiles[0],
    id: "perfil-diseno",
    nombre: "Diseño",
  });
  applications.push({
    ...applications[0],
    id: "otra-solicitud",
    perfilId: "perfil-diseno",
    esAnonima: true,
  });
  applications.forEach((p) => setState(p, "ACEPTADA"));
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
  showPage();
  await screen.findByText(/Solicitud.*Desarrollo frontend/);
  const card = screen
    .getByText(/Solicitud.*Desarrollo frontend/)
    .closest("article");
  userEvent.click(
    within(card).getByRole("button", { name: "Dar de baja de este perfil" }),
  );
  expect(
    axios.request.mock.calls.some(([config]) => config.method === "PATCH"),
  ).toBe(false);
  confirm.mockReturnValue(true);
  userEvent.click(
    within(card).getByRole("button", { name: "Dar de baja de este perfil" }),
  );
  await waitFor(() =>
    expect(
      screen.getAllByRole("button", { name: "Dar de baja de este perfil" }),
    ).toHaveLength(1),
  );
  expect(screen.getByText("Cupo del rol: 0 de 3 ocupados")).toBeInTheDocument();
  expect(screen.getByText("Cupo del rol: 1 de 3 ocupado")).toBeInTheDocument();
  userEvent.click(screen.getByText("Ver datos y contactos de Alias privado"));
  expect(screen.getByText("privado@example.org")).toBeVisible();
  expect(applications[1].estado).toBe("ACEPTADA");
  expect(urls().filter((url) => url.endsWith("/baja"))).toEqual([
    `${basePath}/solicitud-real/baja`,
  ]);
});

test("muestra habilidades faltantes y rechaza sin revelar datos", async () => {
  applications[0].resumenEvaluacion.habilidades = [
    { codigo: "react", titulo: "React" },
  ];
  projects[0].perfiles[0].limiteColaboraciones = null;
  showPage();
  expect(
    await screen.findByText("Cumple 1 de 2 habilidades requeridas."),
  ).toBeInTheDocument();
  expect(screen.getByText("Javascript")).toBeInTheDocument();
  expect(
    screen.getByText("Cupo del rol: 0 ocupados · Sin límite"),
  ).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Rechazar" }));
  expect(await screen.findByText("Rechazada")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Ver perfil" })).toBeNull();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: `${basePath}/solicitud-real/rechazo`,
      method: "PATCH",
    }),
  );
});

test("no confunde un resumen ausente con habilidades vacías", async () => {
  delete applications[0].resumenEvaluacion;
  showPage();
  expect(
    await screen.findByText("Habilidades no disponibles."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Cumple \d/)).not.toBeInTheDocument();
  expect(screen.queryByText("No declaró habilidades.")).not.toBeInTheDocument();
});

test("distingue una persona sin habilidades declaradas", async () => {
  applications[0].resumenEvaluacion.habilidades = [];
  showPage();
  expect(
    await screen.findByText("No declaró habilidades."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Cumple 0 de 2 habilidades requeridas."),
  ).toBeInTheDocument();
});

test("combina proyecto y estado localmente, conserva el enlace e incluye proyectos sin solicitudes", async () => {
  projects.push({
    ...projects[0],
    id: "otro-propio",
    titulo: "Segundo proyecto propio",
  });
  projects.push({
    ...projects[0],
    id: "sin-solicitudes",
    titulo: "Proyecto sin solicitudes",
    perfiles: [],
  });
  applications.push({
    ...applications[0],
    id: "segunda",
    proyectoId: "otro-propio",
  });
  setState(applications[1], "ACEPTADA");
  showPage("/postulaciones?proyecto=proyecto-real");
  await screen.findByRole("option", { name: "Segundo proyecto propio" });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByRole("combobox", { name: "Proyecto" })).toHaveValue(
    "proyecto-real",
  );
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    "",
  );
  expect(screen.getAllByRole("article")).toHaveLength(2);
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Estado de la postulación" }),
    "PENDIENTE",
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    "otro-propio",
  );
  expect(
    screen.getByText("No hay postulaciones para los filtros seleccionados."),
  ).toBeInTheDocument();
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Estado de la postulación" }),
    "",
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    "sin-solicitudes",
  );
  expect(screen.queryByRole("article")).toBeNull();
  expect(axios.request).toHaveBeenCalledTimes(2);
});

test("un error HTTP no muestra ejemplos y permite reintentar", async () => {
  axios.request.mockImplementation((config) =>
    config.url === basePath
      ? Promise.resolve(response({ message: "Colectivo no encontrado" }, 404))
      : defaultRequest(config),
  );
  showPage();
  expect(
    await screen.findByText("Colectivo no encontrado"),
  ).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByRole("article")).toBeInTheDocument();
});

test("sin metadatos conserva solicitudes sin inventar habilidades requeridas ni cupos", async () => {
  axios.request.mockImplementation((config) =>
    config.url === projectPath
      ? Promise.resolve(response({}, 500))
      : defaultRequest(config),
  );
  showPage();
  expect(await screen.findByRole("article")).toBeInTheDocument();
  expect(
    await screen.findByText(/Los nombres de proyectos no pudieron cargarse/),
  ).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Proyecto" })).toBeDisabled();
  expect(screen.queryByText(/Cupo del rol/)).toBeNull();
  expect(screen.queryByText(/Cumple \d/)).toBeNull();
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByText("Cupo del rol: 0 de 3 ocupados"),
  ).toBeInTheDocument();
});

test("un conflicto actualiza estados y cupos sin repetir la escritura", async () => {
  axios.request.mockImplementation((config) => {
    if (config.method === "PATCH") {
      setState(applications[0], "RECHAZADA");
      return Promise.resolve(
        response({ message: "La solicitud ya fue revisada" }, 409),
      );
    }
    return defaultRequest(config);
  });
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Aceptar postulación" }),
  );
  expect(
    await screen.findByText("La solicitud ya fue revisada"),
  ).toBeInTheDocument();
  expect(await screen.findByText("Rechazada")).toBeInTheDocument();
  expect(
    axios.request.mock.calls.filter(([config]) => config.method === "PATCH"),
  ).toHaveLength(1);
  expect(urls().filter((url) => url === projectPath)).toHaveLength(2);
});

test("bloquea acciones simultáneas y conserva la solicitud ante un error", async () => {
  let rejectMutation;
  axios.request.mockImplementation((config) =>
    config.method === "PATCH"
      ? new Promise((resolve, reject) => {
          rejectMutation = reject;
        })
      : defaultRequest(config),
  );
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Aceptar postulación" }),
  );
  expect(screen.getByRole("button", { name: "Rechazar" })).toBeDisabled();
  userEvent.click(screen.getByRole("button", { name: "Rechazar" }));
  await act(async () => rejectMutation(new Error("sin red")));
  expect(
    await screen.findByText(/No pudimos conectar con el servidor/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Aceptar postulación" }),
  ).toBeEnabled();
  expect(
    axios.request.mock.calls.filter(([config]) => config.method === "PATCH"),
  ).toHaveLength(1);
});

test("cancela las lecturas al desmontar y descarta respuestas tardías", async () => {
  const pending = [];
  axios.request.mockImplementation(
    (config) => new Promise((resolve) => pending.push({ config, resolve })),
  );
  const view = showPage();
  await waitFor(() => expect(pending).toHaveLength(2));
  view.unmount();
  expect(pending.every(({ config }) => config.signal.aborted)).toBe(true);
  await act(async () =>
    pending.forEach(({ resolve }) => resolve(response([]))),
  );
  expect(screen.queryByRole("article")).toBeNull();
});

test("muestra un listado vacío real", async () => {
  applications = [];
  showPage();
  expect(
    await screen.findByText(
      "No hay postulaciones para los filtros seleccionados.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
});

test("el recorrido de colaboradora conserva sus servicios mock", async () => {
  const actor = { id: "persona-mock", tipo: "colaboradora" };
  useActor.mockReturnValue({ actor });
  const list = jest.spyOn(postulacionesMock, "listar").mockResolvedValue([]);
  jest.spyOn(proyectosMock, "listar").mockResolvedValue([]);
  showPage();
  expect(
    await screen.findByText(
      "Todavía no hay participaciones públicas aceptadas para mostrar.",
    ),
  ).toBeInTheDocument();
  expect(list).toHaveBeenCalledWith(actor, expect.any(AbortSignal));
  expect(axios.request).not.toHaveBeenCalled();
});
