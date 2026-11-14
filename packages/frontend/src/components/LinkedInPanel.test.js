import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
