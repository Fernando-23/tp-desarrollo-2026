import React from "react";
import axios from "axios";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
let showModalDescriptor, closeDescriptor;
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
  showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() { this.removeAttribute("open"); },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() { this.setAttribute("open", ""); },
  });
  useActor.mockReturnValue({ actor: org });
  projects = [
    {
      id: "proyecto-real",
      colectivoId: org.id,
      titulo: "Proyecto de evaluación",
      descripcion: "Proyecto comunitario para evaluar postulaciones.",
      perfiles: [
        {
          id: "perfil-real",
          nombre: "Desarrollo frontend",
          cantidadHoras: 8,
          unidadCompromiso: "HORAS_MENSUALES",
          modalidadesColaboracion: ["GRATUITA"],
          cuposDisponibles: 3,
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
        nombreFantasia: person.nombreFantasia,
        presentacion: person.presentacion,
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
afterEach(() => {
  jest.restoreAllMocks();
  if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModalDescriptor);
  else delete HTMLDialogElement.prototype.showModal;
  if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "close", closeDescriptor);
  else delete HTMLDialogElement.prototype.close;
});

test.each([false, true])(
  "evalúa con alias y presentación sin contactos, acepta por HTTP y permite la baja individual (anónima: %s)",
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
    expect(screen.getByText(person.nombreFantasia)).toBeVisible();
    expect(screen.getByText(person.presentacion)).toBeVisible();
    expect(screen.getByText(/Enviada el/)).toBeVisible();
    expect(screen.getByText("Los datos de contacto se habilitan al aceptar.")).toBeVisible();
    expect(screen.queryByText("Identidad privada Reservada")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver perfil" })).not.toBeInTheDocument();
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
    userEvent.click(
      screen.getByRole("button", { name: "Dar de baja de este perfil" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Desarrollo frontend/)).toBeInTheDocument();
    userEvent.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    expect(
      await screen.findByText("Cupo del rol: 0 de 3 ocupados"),
    ).toBeInTheDocument();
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
  showPage();
  await screen.findByText(/Solicitud.*Desarrollo frontend/);
  const card = screen
    .getByText(/Solicitud.*Desarrollo frontend/)
    .closest("article");
  userEvent.click(
    within(card).getByRole("button", { name: "Dar de baja de este perfil" }),
  );
  userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }));
  expect(
    axios.request.mock.calls.some(([config]) => config.method === "PATCH"),
  ).toBe(false);
  userEvent.click(
    within(card).getByRole("button", { name: "Dar de baja de este perfil" }),
  );
  userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Dar de baja" }));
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

test.each([null, "   "])("muestra textos de ausencia si alias y presentación no están informados: %p", async valor => {
  applications[0].resumenEvaluacion.nombreFantasia = valor;
  applications[0].resumenEvaluacion.presentacion = valor;
  showPage();
  expect(await screen.findByText("No informado")).toBeVisible();
  expect(screen.getByText("Sin presentación.")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Ver perfil" })).not.toBeInTheDocument();
  expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
});

test.each(["PENDIENTE", "RECHAZADA", "BAJA"])("muestra alias y presentación sin contactos en una %s", async estado => {
  applications[0].estado = estado;
  showPage();
  await screen.findByText("Cumple 2 de 2 habilidades requeridas.");
  expect(screen.getByText(person.nombreFantasia)).toBeVisible();
  expect(screen.getByText(person.presentacion)).toBeVisible();
  expect(screen.getByText(/Enviada el/)).toBeVisible();
  expect(screen.queryByRole("link", { name: "Ver perfil" })).not.toBeInTheDocument();
  expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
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

test.each(["PENDIENTE", "ACEPTADA", "RECHAZADA", "BAJA"])("ordena de más nuevas a más viejas y conserva el orden al filtrar por %s y proyecto", async estado => {
  const base = applications[0];
  projects.push({ ...projects[0], id: "otro-propio", titulo: "Otro proyecto" });
  applications = [
    { ...base, id: "antigua", fechaPostulacion: "2026-11-01T10:00:00Z" },
    { ...base, id: "nueva", fechaPostulacion: "2026-11-08T10:00:00Z" },
    { ...base, id: "empate", fechaPostulacion: "2026-11-08T10:00:00Z" },
    { ...base, id: "otra", proyectoId: "otro-propio", fechaPostulacion: "2026-11-10T10:00:00Z" },
    { ...base, id: "excluida", fechaPostulacion: "2026-11-09T10:00:00Z" },
  ];
  applications.forEach(p => setState(p, p.id === "excluida" ? estado === "PENDIENTE" ? "RECHAZADA" : "PENDIENTE" : estado));
  const ordenOriginal = applications.map(p => p.id);
  const referencias = () => screen.getAllByRole("article").map(card => within(card).getByText(/Solicitud #/).textContent.split(" · ")[0]);
  showPage();
  await screen.findAllByRole("article");
  expect(referencias()).toEqual(["Solicitud #otra", "Solicitud #excluida", "Solicitud #nueva", "Solicitud #empate", "Solicitud #antigua"]);
  userEvent.selectOptions(screen.getByRole("combobox", { name: "Estado de la postulación" }), estado);
  expect(referencias()).toEqual(["Solicitud #otra", "Solicitud #nueva", "Solicitud #empate", "Solicitud #antigua"]);
  userEvent.selectOptions(screen.getByRole("combobox", { name: "Proyecto" }), "proyecto-real");
  expect(referencias()).toEqual(["Solicitud #nueva", "Solicitud #empate", "Solicitud #antigua"]);
  userEvent.selectOptions(screen.getByRole("combobox", { name: "Estado de la postulación" }), "");
  expect(referencias()).toEqual(["Solicitud #excluida", "Solicitud #nueva", "Solicitud #empate", "Solicitud #antigua"]);
  expect(applications.map(p => p.id)).toEqual(ordenOriginal);
  expect(axios.request).toHaveBeenCalledTimes(2);
});

test("revisar una solicitud no cambia el orden por fecha de postulación", async () => {
  const base = applications[0];
  applications = [
    { ...base, id: "antigua", fechaPostulacion: "2026-11-01T10:00:00Z" },
    { ...base, id: "nueva", fechaPostulacion: "2026-11-04T10:00:00Z" },
  ];
  showPage();
  const cards = await screen.findAllByRole("article");
  userEvent.click(within(cards[1]).getByRole("button", { name: "Rechazar" }));
  await screen.findByText("Postulación rechazada.");
  await waitFor(() => expect(within(screen.getAllByRole("article")[1]).getByText("Rechazada")).toBeInTheDocument());
  expect(within(screen.getAllByRole("article")[0]).getByText(/Solicitud #nueva/)).toBeInTheDocument();
  expect(within(screen.getAllByRole("article")[1]).getByText(/Solicitud #antigua/)).toBeInTheDocument();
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

function prepararPersona() {
  useActor.mockReturnValue({ actor: { id: person.id, tipo: "colaboradora" } });
  applications = ["PENDIENTE", "ACEPTADA", "RECHAZADA", "BAJA"].map((estado, index) => ({
    id: `propia-${index}`,
    proyectoId: projects[0].id,
    perfilId: projects[0].perfiles[0].id,
    estado,
    esAnonima: estado === "ACEPTADA",
    personaId: estado === "ACEPTADA" ? null : person.id,
    fechaPostulacion: "2026-11-04T10:00:00Z",
    fechaRevision: estado === "PENDIENTE" ? null : "2026-11-05T10:00:00Z",
    fechaBaja: estado === "BAJA" ? "2026-11-05T12:00:00Z" : null,
    origenBaja: estado === "BAJA" ? "COLECTIVO" : null,
  }));
  axios.request.mockImplementation(({ url, method }) => {
    if (url === `colaboradores/${person.id}/postulaciones` || url === "proyectos") {
      return Promise.resolve(response(url === "proyectos" ? projects : applications));
    }
    if (method === "DELETE" && url === `colaboradores/${person.id}/proyectos/${projects[0].id}/participacion`) {
      const bajas = applications.filter(p => p.proyectoId === projects[0].id && p.estado === "ACEPTADA");
      bajas.forEach(p => Object.assign(p, {
        estado: "BAJA", fechaBaja: "2026-11-06T12:00:00Z", origenBaja: "PERSONA_COLABORADORA",
      }));
      return Promise.resolve(response(bajas));
    }
    throw new Error(`Petición inesperada: ${method} ${url}`);
  });
}

test("la bandeja personal usa HTTP e incluye todos los estados y las anónimas propias", async () => {
  prepararPersona();
  const mockList = jest.spyOn(postulacionesMock, "listar");
  const mockProjects = jest.spyOn(proyectosMock, "listar");
  showPage();
  expect(await screen.findAllByRole("article")).toHaveLength(4);
  expect(screen.getByText(/Participación anónima/)).toBeInTheDocument();
  expect(screen.getByText(/Este es tu espacio personal/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Aceptar postulación" })).toBeNull();
  expect(screen.getAllByRole("button", { name: "Darme de baja del proyecto" })).toHaveLength(1);
  expect(screen.getAllByRole("link", { name: "Proyecto de evaluación" })).toHaveLength(4);
  userEvent.selectOptions(screen.getByRole("combobox", { name: "Estado de la postulación" }), "RECHAZADA");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(within(screen.getByRole("article")).getByText("Rechazada")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(2);
  expect(mockList).not.toHaveBeenCalled();
  expect(mockProjects).not.toHaveBeenCalled();
});

test("ofrece compartir únicamente contribuciones propias aceptadas y públicas", async () => {
  prepararPersona();
  applications.push({ ...applications[1], id: "aceptada-publica", esAnonima: false, personaId: person.id });
  showPage();
  await screen.findAllByRole("article");
  const enlaces = screen.getAllByRole("link", { name: "Compartir mi contribución" });
  expect(enlaces).toHaveLength(1);
  expect(enlaces[0]).toHaveAttribute("href", "/linkedin?proyecto=proyecto-real");
});

test("la persona cancela y luego se da de baja de todos sus roles aceptados del proyecto", async () => {
  prepararPersona();
  applications.push({ ...applications[1], id: "otro-rol", perfilId: "perfil-diseno", esAnonima: false, personaId: person.id });
  applications.push({ ...applications[1], id: "otro-proyecto", proyectoId: "otro-proyecto" });
  showPage();
  await screen.findAllByRole("article");
  userEvent.click(screen.getAllByRole("button", { name: "Darme de baja del proyecto" })[0]);
  let dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/todos tus roles aceptados.*anónimos/)).toBeInTheDocument();
  userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(axios.request.mock.calls.filter(([config]) => config.method === "DELETE")).toHaveLength(0);
  userEvent.click(screen.getAllByRole("button", { name: "Darme de baja del proyecto" })[0]);
  dialog = await screen.findByRole("dialog");
  userEvent.click(within(dialog).getByRole("button", { name: "Darme de baja" }));
  expect(await screen.findByText("Participaciones dadas de baja.")).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByRole("button", { name: "Darme de baja del proyecto" })).toHaveLength(1));
  expect(applications.map(p => p.estado)).toEqual(["PENDIENTE", "BAJA", "RECHAZADA", "BAJA", "BAJA", "ACEPTADA"]);
  const mutations = axios.request.mock.calls.filter(([config]) => config.method === "DELETE");
  expect(mutations).toHaveLength(1);
  expect(mutations[0][0].url).toBe(`colaboradores/${person.id}/proyectos/proyecto-real/participacion`);
  expect(mutations[0][0].data).toBeUndefined();
});

test("la bandeja personal distingue el vacío real de una respuesta ajena inválida", async () => {
  prepararPersona();
  applications = [];
  const view = showPage();
  expect(await screen.findByText("Todavía no te postulaste a ningún proyecto.")).toBeInTheDocument();
  view.unmount();
  prepararPersona();
  applications[0].personaId = "otra-persona";
  showPage();
  expect(await screen.findByText(/no devolvió tus postulaciones en un formato válido/)).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
});


test.each([false, true])("Escape cancela la baja sin enviar HTTP (persona: %s)", async personal => {
  if (personal) prepararPersona();
  else setState(applications[0], "ACEPTADA");
  showPage();
  const trigger = await screen.findByRole("button", { name: personal ? "Darme de baja del proyecto" : "Dar de baja de este perfil" });
  userEvent.click(trigger);
  fireEvent(await screen.findByRole("dialog"), new Event("cancel", { cancelable: true }));
  await act(async () => {});
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "DELETE"].includes(config.method))).toHaveLength(0);
});

test.each([false, true])("doble clic al abrir y confirmar envía una sola baja (persona: %s)", async personal => {
  if (personal) prepararPersona();
  else setState(applications[0], "ACEPTADA");
  showPage();
  userEvent.dblClick(await screen.findByRole("button", { name: personal ? "Darme de baja del proyecto" : "Dar de baja de este perfil" }));
  const dialog = await screen.findByRole("dialog");
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  userEvent.dblClick(within(dialog).getByRole("button", { name: personal ? "Darme de baja" : "Dar de baja" }));
  expect(await screen.findByText(personal ? "Participaciones dadas de baja." : "Postulación dada de baja.")).toBeInTheDocument();
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "DELETE"].includes(config.method))).toHaveLength(1);
});

test.each([null, { id: "otro-colectivo", tipo: "colectivo" }])("cambiar el actor a %p cancela el modal sin dar de baja", async actor => {
  setState(applications[0], "ACEPTADA");
  axios.request.mockImplementation(config => config.url.startsWith("colectivos/otro-colectivo/")
    ? Promise.resolve(response([])) : defaultRequest(config));
  const view = showPage();
  userEvent.click(await screen.findByRole("button", { name: "Dar de baja de este perfil" }));
  const oldConfirm = within(await screen.findByRole("dialog")).getByRole("button", { name: "Dar de baja" });
  useActor.mockReturnValue({ actor });
  view.rerender(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ApplicationsPage /></MemoryRouter>,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(oldConfirm);
  await act(async () => {});
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "DELETE"].includes(config.method))).toHaveLength(0);
});

test("salir de la pantalla antes de continuar la confirmación no envía una baja", async () => {
  setState(applications[0], "ACEPTADA");
  const view = showPage();
  userEvent.click(await screen.findByRole("button", { name: "Dar de baja de este perfil" }));
  const confirm = within(await screen.findByRole("dialog")).getByRole("button", { name: "Dar de baja" });
  act(() => { fireEvent.click(confirm); view.unmount(); });
  await act(async () => {});
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "DELETE"].includes(config.method))).toHaveLength(0);
});
