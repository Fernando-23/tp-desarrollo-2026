import React from "react";
import axios from "axios";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { mensajesService } from "../services/api";
import PersonDetailPage from "./PersonDetailPage";
import MessagesPage from "./MessagesPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));
const org = { id: "colectivo-real", tipo: "colectivo" };
const basePath = `colectivos/${org.id}`;
let person, projects, messages;
const response = (data, status = 200) => ({
  status,
  data: JSON.parse(JSON.stringify(data)),
});
const urls = () => axios.request.mock.calls.map(([config]) => config.url);
function defaultRequest({ url, method, data }) {
  if (url === "colaboradores/persona-real")
    return Promise.resolve(response(person));
  if (url === "colaboradores") return Promise.resolve(response([person]));
  if (url === `${basePath}/postulaciones`) return Promise.resolve(response([]));
  if (url === `${basePath}/proyectos`)
    return Promise.resolve(response(projects));
  if (url === `${basePath}/notificaciones`) {
    if (method === "POST") {
      const message = {
        ...data,
        id: "mensaje-persistido",
        colectivoId: org.id,
        fecha: "2026-11-06T12:00:00Z",
      };
      messages.unshift(message);
      return Promise.resolve(response(message, 201));
    }
    return Promise.resolve(response(messages));
  }
  throw new Error(`Petición inesperada: ${url}`);
}
function showPage(path = "/comunidad/persona-real") {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/comunidad/:id" element={<PersonDetailPage />} />
        <Route path="/mensajes" element={<MessagesPage />} />
      </Routes>
    </MemoryRouter>,
  );
}
async function openForm() {
  userEvent.click(
    await screen.findByRole("button", { name: "Enviar mensaje" }),
  );
  await screen.findByRole("option", { name: "Proyecto abierto" });
}
async function fillForm() {
  await openForm();
  userEvent.selectOptions(screen.getByLabelText("Proyecto"), "proyecto-real");
  userEvent.selectOptions(screen.getByLabelText("Perfil"), "perfil-react");
  userEvent.type(
    screen.getByLabelText("Mensaje de la invitación"),
    "  Nos gustaría tu colaboración.  ",
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  useActor.mockReturnValue({ actor: org });
  person = {
    id: "persona-real",
    nombreFantasia: "Ana React",
    presentacion: "Interfaces",
    pronombres: ["ella"],
    habilidades: [{ codigo: "react", titulo: "React" }],
    aceptaMensajeriaInterna: true,
  };
  const project = {
    id: "proyecto-real",
    colectivoId: org.id,
    titulo: "Proyecto abierto",
    estado: "PUBLICADO",
    busquedaAbierta: true,
    busquedaAbiertaHasta: null,
    perfiles: [
      {
        id: "perfil-react",
        nombre: "Desarrollo React",
        habilidadesRequeridas: ["react"],
        limiteColaboraciones: 1,
        postulacionesAceptadas: [{ id: "ocupante" }],
      },
      {
        id: "perfil-python",
        nombre: "Backend Python",
        habilidadesRequeridas: ["python"],
        postulacionesAceptadas: [],
      },
    ],
  };
  projects = [
    project,
    {
      ...project,
      id: "cerrado",
      titulo: "Proyecto cerrado",
      estado: "CERRADO",
    },
    {
      ...project,
      id: "deshabilitado",
      titulo: "Búsqueda deshabilitada",
      busquedaAbierta: false,
    },
    {
      ...project,
      id: "vencido",
      titulo: "Búsqueda vencida",
      busquedaAbiertaHasta: "2020-01-01T00:00:00Z",
    },
    { ...project, id: "sin-perfiles", titulo: "Sin perfiles", perfiles: [] },
    {
      ...project,
      id: "incompatible",
      titulo: "Solo Python",
      perfiles: [project.perfiles[1]],
    },
  ];
  messages = [];
  axios.request.mockImplementation(defaultRequest);
});
afterEach(() => jest.restoreAllMocks());

test("envía desde el detalle sin contactos habilitados y aparece en la bandeja real", async () => {
  const mockSend = jest.spyOn(mensajesService, "enviar");
  showPage();
  expect(
    await screen.findByText(/No tenés acceso a los contactos/),
  ).toBeInTheDocument();
  expect(urls()).not.toContain(`${basePath}/proyectos`);
  await fillForm();
  userEvent.click(screen.getByRole("button", { name: "Enviar invitación" }));
  expect(
    await screen.findByText("Invitación enviada en la mensajería interna."),
  ).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: `${basePath}/notificaciones`,
      method: "POST",
      data: {
        personaId: person.id,
        proyectoId: "proyecto-real",
        perfilId: "perfil-react",
        contenido: "Nos gustaría tu colaboración.",
      },
    }),
  );
  userEvent.click(screen.getByRole("link", { name: "Ver mensajes enviados" }));
  expect(
    await screen.findByText("Nos gustaría tu colaboración."),
  ).toBeInTheDocument();
  expect(await screen.findByText(/Para Ana React/)).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Proyecto abierto" }),
  ).toBeInTheDocument();
  expect(urls().some((url) => url.includes("medios-de-contacto"))).toBe(false);
  expect(mockSend).not.toHaveBeenCalled();
});

test("ofrece solo proyectos abiertos y perfiles compatibles, sin limitar por cupo", async () => {
  showPage();
  await openForm();
  expect(screen.queryByRole("option", { name: "Proyecto cerrado" })).toBeNull();
  expect(
    screen.queryByRole("option", { name: "Búsqueda deshabilitada" }),
  ).toBeNull();
  expect(screen.queryByRole("option", { name: "Búsqueda vencida" })).toBeNull();
  expect(screen.queryByRole("option", { name: "Sin perfiles" })).toBeNull();
  expect(screen.queryByRole("option", { name: "Solo Python" })).toBeNull();
  userEvent.selectOptions(screen.getByLabelText("Proyecto"), "proyecto-real");
  expect(
    screen.getByRole("option", { name: "Desarrollo React" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "Backend Python" })).toBeNull();
  expect(
    screen.getByRole("button", { name: "Enviar invitación" }),
  ).toBeDisabled();
});

test("permite enviar desde el detalle con una sola requerida de un perfil y excluye perfiles cerrados", async () => {
  projects[0].perfiles[0].habilidadesRequeridas.push("javascript");
  projects[0].perfiles.push({ ...projects[0].perfiles[0], id: "cerrado", nombre: "Perfil cerrado", busquedaAbierta: false });
  showPage("/comunidad/persona-real?proyecto=proyecto-real&perfil=perfil-react");
  await openForm();
  expect(screen.getByLabelText("Perfil")).toHaveValue("perfil-react");
  expect(screen.queryByRole("option", { name: "Perfil cerrado" })).not.toBeInTheDocument();
  userEvent.type(screen.getByLabelText("Mensaje de la invitación"), "Invitación con coincidencia parcial");
  userEvent.click(screen.getByRole("button", { name: "Enviar invitación" }));
  expect(await screen.findByText("Invitación enviada en la mensajería interna.")).toBeInTheDocument();
  expect(messages).toHaveLength(1);
});

test("conserva contexto al volver y preselecciona proyecto/perfil válidos", async () => {
  showPage(
    "/comunidad/persona-real?proyecto=proyecto-real&perfil=perfil-react",
  );
  expect(
    screen.getByRole("link", { name: /Volver a la comunidad/ }),
  ).toHaveAttribute(
    "href",
    "/comunidad?proyecto=proyecto-real&perfil=perfil-react",
  );
  await openForm();
  expect(screen.getByLabelText("Proyecto")).toHaveValue("proyecto-real");
  expect(screen.getByLabelText("Perfil")).toHaveValue("perfil-react");
  expect(
    axios.request.mock.calls.some(([config]) => config.method === "POST"),
  ).toBe(false);
});

test("no permite enviar selecciones de URL ajenas o incompatibles", async () => {
  showPage("/comunidad/persona-real?proyecto=ajeno&perfil=perfil-python");
  await openForm();
  expect(
    screen.getByText(/La selección anterior ya no está disponible/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Proyecto")).toHaveValue("");
  expect(
    screen.getByRole("button", { name: "Enviar invitación" }),
  ).toBeDisabled();
});

test.each([null, { id: "otra-persona", tipo: "colaboradora" }])(
  "actor %p no obtiene formulario ni proyectos privados",
  async (actor) => {
    useActor.mockReturnValue({ actor });
    showPage();
    await screen.findByRole("heading", { name: "Ana React" });
    expect(
      screen.queryByRole("button", { name: "Enviar mensaje" }),
    ).toBeNull();
    expect(urls()).toEqual(["colaboradores/persona-real"]);
  },
);

test("una persona con mensajería deshabilitada conserva su detalle sin invitación", async () => {
  person.aceptaMensajeriaInterna = false;
  showPage();
  expect(
    await screen.findByText("No tiene habilitada la mensajería interna."),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Enviar mensaje" }),
  ).toBeNull();
});

test("sin proyectos compatibles muestra vacío sin habilitar el envío", async () => {
  projects = [];
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Enviar mensaje" }),
  );
  expect(
    await screen.findByText(/No tenés proyectos con búsqueda abierta/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Enviar invitación" }),
  ).toBeDisabled();
});

test("un fallo de carga permite reintentar sin perder el texto", async () => {
  axios.request.mockImplementation((config) =>
    config.url === `${basePath}/proyectos`
      ? Promise.resolve(response({}, 500))
      : defaultRequest(config),
  );
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Enviar mensaje" }),
  );
  await screen.findByRole("button", { name: "Reintentar" });
  userEvent.type(
    screen.getByLabelText("Mensaje de la invitación"),
    "Mi borrador",
  );
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByRole("option", { name: "Proyecto abierto" });
  expect(screen.getByLabelText("Mensaje de la invitación")).toHaveValue(
    "Mi borrador",
  );
});

test("un conflicto de búsqueda vencida recarga opciones y conserva el borrador sin repetir POST", async () => {
  axios.request.mockImplementation((config) => {
    if (config.method === "POST") {
      projects[0].busquedaAbierta = false;
      return Promise.resolve(
        response({ message: "La búsqueda ya no está abierta" }, 409),
      );
    }
    return defaultRequest(config);
  });
  showPage();
  await fillForm();
  userEvent.click(screen.getByRole("button", { name: "Enviar invitación" }));
  expect(
    await screen.findByText("La búsqueda ya no está abierta"),
  ).toBeInTheDocument();
  expect(
    await screen.findByText(/No tenés proyectos con búsqueda abierta/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Mensaje de la invitación")).toHaveValue(
    "  Nos gustaría tu colaboración.  ",
  );
  expect(
    axios.request.mock.calls.filter(([config]) => config.method === "POST"),
  ).toHaveLength(1);
});

test("bloquea doble envío y cancelación mientras espera al servidor", async () => {
  let resolvePost;
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? new Promise((resolve) => {
          resolvePost = () =>
            resolve(
              response(
                {
                  ...config.data,
                  id: "nuevo",
                  colectivoId: org.id,
                  fecha: "2026-11-06T12:00:00Z",
                },
                201,
              ),
            );
        })
      : defaultRequest(config),
  );
  showPage();
  await fillForm();
  userEvent.click(screen.getByRole("button", { name: "Enviar invitación" }));
  expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  expect(screen.getByLabelText("Mensaje de la invitación")).toBeDisabled();
  userEvent.click(screen.getByRole("button", { name: "Enviando…" }));
  await act(async () => resolvePost());
  expect(
    await screen.findByText("Invitación enviada en la mensajería interna."),
  ).toBeInTheDocument();
  expect(
    axios.request.mock.calls.filter(([config]) => config.method === "POST"),
  ).toHaveLength(1);
});

test("un error de red conserva el mensaje y no confirma éxito", async () => {
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? Promise.reject(new Error("sin red"))
      : defaultRequest(config),
  );
  showPage();
  await fillForm();
  userEvent.click(screen.getByRole("button", { name: "Enviar invitación" }));
  expect(
    await screen.findByText(/No pudimos conectar con el servidor/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Mensaje de la invitación")).toHaveValue(
    "  Nos gustaría tu colaboración.  ",
  );
  expect(
    screen.queryByText("Invitación enviada en la mensajería interna."),
  ).toBeNull();
});

test("una respuesta de creación incompleta pide consultar enviados antes de repetir", async () => {
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? Promise.resolve(response({}, 201))
      : defaultRequest(config),
  );
  showPage();
  await fillForm();
  userEvent.click(screen.getByRole("button", { name: "Enviar invitación" }));
  expect(
    await screen.findByText(/Consultá Mensajes enviados antes de repetir/),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Invitación enviada en la mensajería interna."),
  ).toBeNull();
});

test("cancelar el formulario aborta la lectura de proyectos sin enviar", async () => {
  let signal;
  axios.request.mockImplementation((config) =>
    config.url === `${basePath}/proyectos`
      ? new Promise(() => {
          signal = config.signal;
        })
      : defaultRequest(config),
  );
  showPage();
  userEvent.click(
    await screen.findByRole("button", { name: "Enviar mensaje" }),
  );
  await waitFor(() => expect(signal).toBeDefined());
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(signal.aborted).toBe(true);
  expect(
    screen.getByRole("button", { name: "Enviar mensaje" }),
  ).toBeInTheDocument();
  expect(
    axios.request.mock.calls.some(([config]) => config.method === "POST"),
  ).toBe(false);
});
