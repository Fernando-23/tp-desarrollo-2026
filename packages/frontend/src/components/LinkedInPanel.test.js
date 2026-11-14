import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import LinkedInPanel from "./LinkedInPanel";
import { linkedinService } from "../services/linkedin";
import { postulacionesService } from "../services/postulaciones";
import { proyectosService } from "../services/proyectos";
import { useActor } from "../hooks/useActor";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("../services/linkedin", () => ({
  linkedinService: {
    estado: jest.fn(),
    conectar: jest.fn(),
    desconectar: jest.fn(),
    publicar: jest.fn(),
  },
}));
jest.mock("../services/postulaciones", () => ({
  postulacionesService: { listarPorPersona: jest.fn() },
}));
jest.mock("../services/proyectos", () => ({
  proyectosService: { listar: jest.fn() },
}));

function Ubicacion() {
  const { pathname, search } = useLocation();
  return <output data-testid="ubicacion">{pathname + search}</output>;
}

function mostrar(ruta = "/linkedin?linkedin=conectado") {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <LinkedInPanel />
      <Ubicacion />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useActor.mockReturnValue({ actor: { id: "persona-demo", tipo: "colaboradora" } });
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: true });
  linkedinService.desconectar.mockResolvedValue(undefined);
  postulacionesService.listarPorPersona.mockResolvedValue([]);
  proyectosService.listar.mockResolvedValue([]);
});

test("tras conectar, el aviso OAuth se muestra y la URL se limpia sin perder otros parámetros", async () => {
  mostrar("/linkedin?linkedin=conectado&origen=perfil");
  expect(await screen.findByText("Tu cuenta de LinkedIn quedó conectada.")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toBe("/linkedin?origen=perfil"));
  expect(screen.getByRole("button", { name: "Desconectar LinkedIn" })).toBeInTheDocument();
});

test("desconectar elimina el aviso de conexión anterior y refleja el estado real", async () => {
  linkedinService.estado
    .mockResolvedValueOnce({ configurado: true, conectado: true })
    .mockResolvedValueOnce({ configurado: true, conectado: false });
  mostrar();
  expect(await screen.findByText("Tu cuenta de LinkedIn quedó conectada.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Desconectar LinkedIn" }));
  expect(await screen.findByText("LinkedIn desconectado.")).toBeInTheDocument();
  expect(screen.queryByText("Tu cuenta de LinkedIn quedó conectada.")).not.toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Conectar mi LinkedIn" })).toBeInTheDocument();
  expect(linkedinService.desconectar).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("ubicacion").textContent).toBe("/linkedin");
});

test("no anuncia conexión exitosa si la API indica que la cuenta está desconectada", async () => {
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: false });
  mostrar();
  expect(await screen.findByRole("button", { name: "Conectar mi LinkedIn" })).toBeInTheDocument();
  expect(screen.queryByText("Tu cuenta de LinkedIn quedó conectada.")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toBe("/linkedin"));
});

test("el error OAuth se informa una sola vez y se limpia de la URL", async () => {
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: false });
  mostrar("/linkedin?linkedin=cancelado");
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo completar la conexión");
  await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toBe("/linkedin"));
});

function prepararParticipaciones() {
  postulacionesService.listarPorPersona.mockResolvedValue([
    { proyectoId: "proyecto-publico", estado: "ACEPTADA", esAnonima: false },
    { proyectoId: "proyecto-publico", estado: "ACEPTADA", esAnonima: false },
    { proyectoId: "proyecto-anonimo", estado: "ACEPTADA", esAnonima: true },
    { proyectoId: "proyecto-pendiente", estado: "PENDIENTE", esAnonima: false },
    { proyectoId: "proyecto-rechazado", estado: "RECHAZADA", esAnonima: false },
    { proyectoId: "proyecto-baja", estado: "BAJA", esAnonima: false },
  ]);
  proyectosService.listar.mockResolvedValue([{ id: "proyecto-publico", titulo: "Mapa solidario" }]);
}

test("sin conexión permite seleccionar la contribución y pide conectar recién al publicar", async () => {
  prepararParticipaciones();
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: false });
  mostrar("/linkedin?proyecto=proyecto-publico");
  const selector = await screen.findByRole("combobox", { name: "Participación aceptada" });
  expect(selector).toHaveValue("proyecto-publico");
  expect(screen.getAllByRole("option")).toHaveLength(2);
  expect(screen.queryByText(/Para publicar, primero/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Publicar en LinkedIn" }));
  expect(await screen.findByText(/Para publicar, primero/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "conectá tu cuenta de LinkedIn" })).toHaveAttribute("href", "/linkedin");
  expect(selector).toHaveValue("proyecto-publico");
  expect(linkedinService.publicar).not.toHaveBeenCalled();
});

test.each(["proyecto-anonimo", "proyecto-pendiente", "proyecto-rechazado", "proyecto-baja", "ajeno"])("no preselecciona un proyecto no habilitado: %s", async proyectoId => {
  prepararParticipaciones();
  mostrar(`/linkedin?proyecto=${proyectoId}`);
  expect(await screen.findByRole("combobox")).toHaveValue("");
  expect(screen.getByRole("button", { name: "Publicar en LinkedIn" })).toBeDisabled();
  expect(linkedinService.publicar).not.toHaveBeenCalled();
});

test("publica la contribución seleccionada y bloquea otro envío mientras comprueba la conexión", async () => {
  prepararParticipaciones();
  let resolver;
  linkedinService.estado
    .mockResolvedValueOnce({ configurado: true, conectado: true })
    .mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
  linkedinService.publicar.mockResolvedValue({ publicado: true });
  mostrar("/linkedin?proyecto=proyecto-publico");
  const boton = await screen.findByRole("button", { name: "Publicar en LinkedIn" });
  fireEvent.click(boton);
  fireEvent.click(boton);
  expect(screen.getByRole("button", { name: "Publicando…" })).toBeDisabled();
  resolver({ configurado: true, conectado: true });
  expect(await screen.findByText("¡Publicación creada en LinkedIn!")).toBeInTheDocument();
  expect(linkedinService.publicar).toHaveBeenCalledTimes(1);
  expect(linkedinService.publicar).toHaveBeenCalledWith("proyecto-publico");
});

test("un fallo al comprobar la conexión conserva la selección y permite reintentar", async () => {
  prepararParticipaciones();
  linkedinService.estado
    .mockResolvedValueOnce({ configurado: true, conectado: true })
    .mockRejectedValueOnce(new Error("Sin red"));
  mostrar("/linkedin?proyecto=proyecto-publico");
  fireEvent.click(await screen.findByRole("button", { name: "Publicar en LinkedIn" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos comprobar la conexión");
  expect(screen.getByRole("combobox")).toHaveValue("proyecto-publico");
  expect(screen.getByRole("button", { name: "Publicar en LinkedIn" })).toBeEnabled();
  expect(linkedinService.publicar).not.toHaveBeenCalled();
});

test("el colectivo desconectado recibe las instrucciones para compartir desde sus proyectos", async () => {
  useActor.mockReturnValue({ actor: { id: "colectivo", tipo: "colectivo" } });
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: false });
  mostrar("/linkedin");
  expect(await screen.findByText(/elegí «Compartir proyecto»/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver mis proyectos" })).toHaveAttribute("href", "/mis-proyectos");
  expect(postulacionesService.listarPorPersona).not.toHaveBeenCalled();
});

test("salir durante la comprobación de conexión no dispara la publicación", async () => {
  prepararParticipaciones();
  let resolver;
  linkedinService.estado
    .mockResolvedValueOnce({ configurado: true, conectado: true })
    .mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
  const vista = mostrar("/linkedin?proyecto=proyecto-publico");
  fireEvent.click(await screen.findByRole("button", { name: "Publicar en LinkedIn" }));
  vista.unmount();
  await act(async () => { resolver({ configurado: true, conectado: true }); });
  expect(linkedinService.publicar).not.toHaveBeenCalled();
});
