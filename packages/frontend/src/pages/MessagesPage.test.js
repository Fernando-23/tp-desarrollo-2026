import React from "react";
import axios from "axios";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { mensajesService, proyectosService } from "../services/api";
import MessagesPage from "./MessagesPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));
const org = { id: "colectivo-real", tipo: "colectivo" };
const path = `colectivos/${org.id}/notificaciones`;
let messages;
const response = (data, status = 200) => ({ status, data });
function defaultRequest({ url }) {
  if (url === path) return Promise.resolve(response(messages));
  if (url === `colectivos/${org.id}/proyectos`)
    return Promise.resolve(
      response([
        {
          id: "proyecto-real",
          colectivoId: org.id,
          titulo: "Proyecto real",
          perfiles: [{ id: "perfil-real", nombre: "Desarrollo" }],
        },
      ]),
    );
  if (url === "colaboradores")
    return Promise.resolve(
      response([
        {
          id: "persona-real",
          nombreFantasia: "Ana",
          aceptaMensajeriaInterna: true,
          habilidades: [],
        },
      ]),
    );
  throw new Error(`Petición inesperada: ${url}`);
}
function showPage() {
  return render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <MessagesPage />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  useActor.mockReturnValue({ actor: org });
  messages = [
    {
      id: "primera",
      colectivoId: org.id,
      proyectoId: "proyecto-real",
      perfilId: "perfil-real",
      personaId: "persona-real",
      fecha: "2026-11-06T12:00:00Z",
      contenido: "Colaboración con React",
    },
    {
      id: "segunda",
      colectivoId: org.id,
      proyectoId: "proyecto-real",
      perfilId: "perfil-eliminado",
      personaId: "persona-ausente",
      fecha: "2026-11-05T12:00:00Z",
      contenido: "Otro mensaje",
    },
  ];
  axios.request.mockImplementation(defaultRequest);
});
afterEach(() => jest.restoreAllMocks());

test("lista mensajes HTTP del colectivo y conserva búsqueda local y actualización", async () => {
  const mock = jest.spyOn(mensajesService, "listar");
  showPage();
  expect(await screen.findByText("Colaboración con React")).toBeInTheDocument();
  expect(await screen.findByText(/Para Ana/)).toBeInTheDocument();
  expect(screen.getByText(/Perfil perfil-e/)).toBeInTheDocument();
  expect(screen.getByText(/Para persona persona-/)).toBeInTheDocument();
  expect(screen.getAllByRole("article")[0]).toHaveTextContent(
    "Colaboración con React",
  );
  expect(
    screen.getByRole("link", { name: "Buscar personas ↗" }),
  ).toHaveAttribute("href", "/comunidad");
  expect(
    axios.request.mock.calls.every(([config]) => config.url !== "proyectos"),
  ).toBe(true);
  const count = axios.request.mock.calls.length;
  userEvent.type(screen.getByLabelText("Buscar en los mensajes"), "REACT");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(axios.request).toHaveBeenCalledTimes(count);
  userEvent.clear(screen.getByLabelText("Buscar en los mensajes"));
  messages = [];
  userEvent.click(screen.getByRole("button", { name: "Actualizar bandeja" }));
  expect(
    await screen.findByText(/Buscá personas compatibles/),
  ).toBeInTheDocument();
  expect(
    axios.request.mock.calls.filter(([config]) => config.url === path),
  ).toHaveLength(2);
  expect(mock).not.toHaveBeenCalled();
});

test("distingue búsqueda sin coincidencias de bandeja vacía", async () => {
  showPage();
  await screen.findByText("Colaboración con React");
  userEvent.type(
    screen.getByLabelText("Buscar en los mensajes"),
    "inexistente",
  );
  expect(
    screen.getByText("No hay mensajes con ese contenido."),
  ).toBeInTheDocument();
});

test("un error HTTP no muestra ejemplos y ofrece reintento", async () => {
  axios.request.mockImplementation((config) =>
    config.url === path
      ? Promise.resolve(
          response({ message: "No se pudo obtener la bandeja" }, 503),
        )
      : defaultRequest(config),
  );
  showPage();
  expect(
    await screen.findByText("No se pudo obtener la bandeja"),
  ).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Colaboración con React")).toBeInTheDocument();
});

test.each([
  null,
  [{ id: "incompleto" }],
  [{ id: "ajeno", colectivoId: "otro" }],
])("rechaza un contrato inválido %p", async (data) => {
  axios.request.mockImplementation((config) =>
    config.url === path
      ? Promise.resolve(response(data))
      : defaultRequest(config),
  );
  showPage();
  expect(
    await screen.findByText(/mensajes del colectivo en un formato válido/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
});

test("fallos de nombres no impiden ver el mensaje y actualizar permite recuperarlos", async () => {
  axios.request.mockImplementation((config) =>
    config.url === path
      ? defaultRequest(config)
      : Promise.resolve(response({}, 500)),
  );
  showPage();
  expect(await screen.findByText("Colaboración con React")).toBeInTheDocument();
  expect(
    await screen.findByText(
      /No se pudieron cargar los nombres de las personas/,
    ),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole("heading", { name: "Proyecto proyecto" }),
  ).toHaveLength(2);
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Actualizar bandeja" }));
  expect(await screen.findByText(/Para Ana/)).toBeInTheDocument();
});

test("al desmontar aborta las lecturas y descarta respuestas tardías", async () => {
  const pending = [];
  axios.request.mockImplementation(
    (config) => new Promise((resolve) => pending.push({ config, resolve })),
  );
  const view = showPage();
  await waitFor(() => expect(pending).toHaveLength(3));
  view.unmount();
  expect(pending.every(({ config }) => config.signal.aborted)).toBe(true);
  await act(async () =>
    pending.forEach(({ resolve }) => resolve(response([]))),
  );
  expect(screen.queryByRole("article")).toBeNull();
});

test("el recorrido de recibidos de colaboradora conserva mock", async () => {
  const actor = { tipo: "colaboradora", id: "persona-mock" };
  useActor.mockReturnValue({ actor });
  const mock = jest.spyOn(mensajesService, "listar").mockResolvedValue([]);
  jest.spyOn(proyectosService, "listar").mockResolvedValue([]);
  showPage();
  expect(
    await screen.findByText(/Acá vas a encontrar las invitaciones/),
  ).toBeInTheDocument();
  expect(mock).toHaveBeenCalledWith(actor, expect.any(AbortSignal));
  expect(axios.request).not.toHaveBeenCalled();
});
