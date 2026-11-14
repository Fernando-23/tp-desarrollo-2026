import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ProjectProfiles from "./ProjectProfiles";
import { proyectosService } from "../services/proyectos";
import { habilidadesService } from "../services/habilidades";

jest.mock("../services/proyectos", () => ({
  proyectosService: {
    crearPerfil: jest.fn(),
    actualizarPerfil: jest.fn(),
    eliminarPerfil: jest.fn(),
  },
}));
jest.mock("../services/habilidades", () => ({
  habilidadesService: { listar: jest.fn() },
}));
jest.mock("../services/postulaciones", () => ({
  postulacionesService: { listarPorPersona: jest.fn(), crear: jest.fn() },
}));
const { postulacionesService } = jest.requireMock("../services/postulaciones");
beforeEach(() => postulacionesService.listarPorPersona.mockResolvedValue([]));
const profile = () => ({
  id: "rol",
  nombre: "Desarrollo React",
  descripcion: "Interfaces para la comunidad",
  cantidadHoras: 8,
  unidadCompromiso: "HORAS_MENSUALES",
  limiteColaboraciones: 3,
  cuposDisponibles: 1,
  busquedaAbierta: true,
  modalidadesColaboracion: ["GRATUITA"],
  habilidadesRequeridas: ["react"],
  habilidadesOpcionales: [],
  postulacionesAceptadas: [
    {
      id: "publica",
      esAnonima: false,
      personaPublica: { id: "persona", nombreFantasia: "Nube" },
    },
    { id: "anonima", esAnonima: true, personaPublica: null },
  ],
});
const project = () => ({
  id: "proyecto",
  estado: "PUBLICADO",
  busquedaAbierta: true,
  busquedaAbiertaHasta: null,
  perfiles: [profile()],
});
const owner = { id: "duenio", tipo: "colectivo" };
const show = (changes = {}) => {
  const onSaved = jest.fn();
  const props = {
    project: project(),
    actor: owner,
    canManage: true,
    onSaved,
    ...changes,
  };
  return {
    ...render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ProjectProfiles {...props} />
      </MemoryRouter>,
    ),
    onSaved,
  };
};
let showModal, close;
beforeEach(() => {
  jest.clearAllMocks();
  habilidadesService.listar.mockResolvedValue([
    { codigo: "react", titulo: "React" },
    { codigo: "rust", titulo: "Rust" },
  ]);
  proyectosService.crearPerfil.mockResolvedValue({ id: "nuevo" });
  proyectosService.actualizarPerfil.mockResolvedValue({ id: "rol" });
  proyectosService.eliminarPerfil.mockResolvedValue(null);
  showModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  close = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
});
afterEach(() => {
  if (showModal)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModal);
  else delete HTMLDialogElement.prototype.showModal;
  if (close) Object.defineProperty(HTMLDialogElement.prototype, "close", close);
  else delete HTMLDialogElement.prototype.close;
});

test("el dueño crea un perfil con el formulario y conserva el alcance del proyecto", async () => {
  const { onSaved } = show();
  userEvent.click(screen.getByRole("button", { name: "Agregar perfil" }));
  const form = await screen.findByRole("form", { name: "Agregar perfil" });
  userEvent.type(within(form).getByLabelText(/Nombre del rol/), "Tester");
  userEvent.type(
    within(form).getByLabelText(/Descripción del rol/),
    "Pruebas para la comunidad",
  );
  userEvent.click(within(form).getByText("Seleccionar habilidades"));
  userEvent.click(within(form).getByRole("checkbox", { name: "React" }));
  userEvent.click(within(form).getByRole("button", { name: "Guardar perfil" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith("Perfil creado."));
  expect(proyectosService.crearPerfil).toHaveBeenCalledWith(
    "proyecto",
    expect.objectContaining({
      nombre: "Tester",
      habilidadesRequeridas: ["react"],
      limiteColaboraciones: null,
      busquedaAbierta: true,
    }),
  );
});

test("editar conserva el ID y envía habilidades y apertura sin modificar las participaciones", async () => {
  const { onSaved } = show();
  userEvent.click(
    screen.getByRole("button", { name: "Editar perfil Desarrollo React" }),
  );
  const form = await screen.findByRole("form", {
    name: "Editar perfil Desarrollo React",
  });
  userEvent.clear(within(form).getByLabelText(/Nombre del rol/));
  userEvent.type(
    within(form).getByLabelText(/Nombre del rol/),
    "Desarrollo Rust",
  );
  userEvent.click(form.querySelector(".skill-selector summary"));
  userEvent.click(within(form).getByRole("checkbox", { name: "React" }));
  userEvent.click(within(form).getByRole("checkbox", { name: "Rust" }));
  userEvent.click(
    within(form).getByRole("checkbox", {
      name: "Recibir postulaciones en este perfil",
    }),
  );
  userEvent.click(within(form).getByRole("button", { name: "Guardar perfil" }));
  await waitFor(() =>
    expect(onSaved).toHaveBeenCalledWith("Perfil actualizado."),
  );
  expect(proyectosService.actualizarPerfil).toHaveBeenCalledWith(
    "proyecto",
    "rol",
    expect.objectContaining({
      nombre: "Desarrollo Rust",
      habilidadesRequeridas: ["rust"],
      limiteColaboraciones: 3,
      busquedaAbierta: false,
    }),
  );
  expect(proyectosService.actualizarPerfil.mock.calls[0][2]).not.toHaveProperty(
    "postulacionesAceptadas",
  );
});

test("rechaza un cupo inferior a las aceptadas y no envía el formulario", async () => {
  show();
  userEvent.click(
    screen.getByRole("button", { name: "Editar perfil Desarrollo React" }),
  );
  const form = await screen.findByRole("form");
  userEvent.clear(within(form).getByLabelText("Cupo (opcional)"));
  userEvent.type(within(form).getByLabelText("Cupo (opcional)"), "1");
  userEvent.click(within(form).getByRole("button", { name: "Guardar perfil" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "2 colaboraciones aceptadas",
  );
  expect(proyectosService.actualizarPerfil).not.toHaveBeenCalled();
});

test("cancelar una edición no realiza ninguna escritura", async () => {
  show();
  userEvent.click(
    screen.getByRole("button", { name: "Editar perfil Desarrollo React" }),
  );
  const form = await screen.findByRole("form");
  userEvent.type(within(form).getByLabelText(/Nombre del rol/), " cambio");
  userEvent.click(within(form).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("form")).toBeNull();
  expect(proyectosService.actualizarPerfil).not.toHaveBeenCalled();
});

test("eliminar exige confirmación y muestra el error de historial conservando el perfil", async () => {
  proyectosService.eliminarPerfil.mockRejectedValue(
    new Error(
      "No se puede eliminar un perfil con postulaciones. Cerrá su búsqueda.",
    ),
  );
  const { onSaved } = show();
  userEvent.click(
    screen.getByRole("button", { name: "Eliminar perfil Desarrollo React" }),
  );
  let modal = await screen.findByRole("dialog");
  userEvent.click(within(modal).getByRole("button", { name: "Cancelar" }));
  expect(proyectosService.eliminarPerfil).not.toHaveBeenCalled();
  userEvent.click(
    screen.getByRole("button", { name: "Eliminar perfil Desarrollo React" }),
  );
  modal = await screen.findByRole("dialog");
  userEvent.click(
    within(modal).getByRole("button", { name: "Eliminar perfil" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("postulaciones");
  expect(
    screen.getByRole("heading", { name: "Desarrollo React" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Nube" })).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});

test("elimina un perfil vacío solo después de confirmar", async () => {
  const { onSaved } = show();
  userEvent.click(
    screen.getByRole("button", { name: "Eliminar perfil Desarrollo React" }),
  );
  const modal = await screen.findByRole("dialog");
  userEvent.click(
    within(modal).getByRole("button", { name: "Eliminar perfil" }),
  );
  await waitFor(() =>
    expect(onSaved).toHaveBeenCalledWith("Perfil eliminado."),
  );
  expect(proyectosService.eliminarPerfil).toHaveBeenCalledTimes(1);
  expect(proyectosService.eliminarPerfil).toHaveBeenCalledWith(
    "proyecto",
    "rol",
  );
});

test.each([true, false])(
  "abrir/cerrar búsqueda (%p) cambia solo la apertura",
  async (abierto) => {
    const p = project();
    p.perfiles[0].busquedaAbierta = abierto;
    const { onSaved } = show({ project: p });
    userEvent.click(
      screen.getByRole("button", {
        name: `${abierto ? "Cerrar" : "Abrir"} búsqueda de Desarrollo React`,
      }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(proyectosService.actualizarPerfil).toHaveBeenCalledWith(
      "proyecto",
      "rol",
      { busquedaAbierta: !abierto },
    );
  },
);

test.each([
  null,
  { id: "persona", tipo: "colaboradora" },
  { id: "otro", tipo: "colectivo" },
])("actores sin propiedad no ven controles: %j", (actor) => {
  show({ actor, canManage: false });
  expect(screen.queryByRole("button", { name: "Agregar perfil" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Editar perfil/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Eliminar perfil/ })).toBeNull();
});

test("un proyecto cerrado queda sin controles y un perfil cerrado no admite postulación", () => {
  const p = project();
  p.estado = "CERRADO";
  const view = show({ project: p });
  expect(screen.queryByRole("button", { name: "Agregar perfil" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Editar perfil/ })).toBeNull();
  view.unmount();
  const abierto = project();
  abierto.perfiles[0].busquedaAbierta = false;
  show({
    project: abierto,
    actor: { id: "persona", tipo: "colaboradora" },
    canManage: false,
  });
  expect(screen.queryByRole("button", { name: "Postularme" })).toBeNull();
  expect(
    screen.getByText(
      "La búsqueda está cerrada. No se reciben nuevas postulaciones.",
    ),
  ).toBeInTheDocument();
});

describe("postulación propia de la colaboradora", () => {
  const colaboradora = { id: "persona", tipo: "colaboradora" };
  const propia = (changes = {}) => ({ id: "post", proyectoId: "proyecto", perfilId: "rol", estado: "PENDIENTE", ...changes });

  test.each([
    ["PENDIENTE", "Ya te postulaste a este perfil. Tu postulación está pendiente de revisión."],
    ["ACEPTADA", "Ya participás en este perfil."],
  ])("con una postulación %s no ofrece postularse de nuevo", async (estado, texto) => {
    postulacionesService.listarPorPersona.mockResolvedValue([propia({ estado })]);
    show({ actor: colaboradora, canManage: false });

    expect(await screen.findByText(texto)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Postularme" })).toBeNull();
    expect(screen.getByRole("link", { name: "Ver Mis postulaciones" })).toHaveAttribute("href", "/postulaciones");
    expect(postulacionesService.listarPorPersona).toHaveBeenCalledWith("persona", expect.any(AbortSignal));
  });

  test.each([
    ["rechazada o dada de baja", [propia({ estado: "RECHAZADA" }), propia({ id: "otra", estado: "BAJA" })]],
    ["de otro perfil o proyecto", [propia({ perfilId: "otro-rol" }), propia({ proyectoId: "otro-proyecto" })]],
  ])("con una postulación %s sigue ofreciendo postularse", async (_, postulaciones) => {
    postulacionesService.listarPorPersona.mockResolvedValue(postulaciones);
    show({ actor: colaboradora, canManage: false });

    await waitFor(() => expect(postulacionesService.listarPorPersona).toHaveBeenCalled());
    expect(await screen.findByRole("button", { name: "Postularme" })).toBeInTheDocument();
    expect(screen.queryByText(/Ya te postulaste|Ya participás/)).toBeNull();
  });

  test("si no se pueden cargar sus postulaciones muestra el botón igual", async () => {
    postulacionesService.listarPorPersona.mockRejectedValue(new Error("sin conexión"));
    show({ actor: colaboradora, canManage: false });

    await waitFor(() => expect(postulacionesService.listarPorPersona).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Postularme" })).toBeInTheDocument();
  });

  test("si el servidor rechaza una repetida, recarga y reemplaza el formulario por el aviso", async () => {
    postulacionesService.listarPorPersona.mockResolvedValueOnce([]).mockResolvedValue([propia()]);
    postulacionesService.crear.mockRejectedValue(new Error("Ya tenés una postulación pendiente o aceptada en este perfil"));
    show({ actor: colaboradora, canManage: false });

    userEvent.click(await screen.findByRole("button", { name: "Postularme" }));
    userEvent.click(screen.getByRole("button", { name: "Confirmar postulación" }));

    expect(await screen.findByText(/Ya te postulaste a este perfil/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar postulación" })).toBeNull();
    expect(postulacionesService.listarPorPersona).toHaveBeenCalledTimes(2);
  });

  test("el colectivo y las visitas no consultan postulaciones propias", () => {
    show();
    show({ actor: null, canManage: false });
    expect(postulacionesService.listarPorPersona).not.toHaveBeenCalled();
  });
});

test("una confirmación pendiente se cancela al salir de la pantalla", async () => {
  const view = show();
  userEvent.click(
    screen.getByRole("button", { name: "Eliminar perfil Desarrollo React" }),
  );
  const modal = await screen.findByRole("dialog");
  fireEvent(modal, new Event("cancel", { cancelable: true }));
  expect(proyectosService.eliminarPerfil).not.toHaveBeenCalled();
  view.unmount();
});
