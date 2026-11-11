import React from "react";
import axios from "axios";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ActorProvider, useActor } from "./useActor";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const persona = {
  id: "persona-real",
  nombre: "Fer",
  apellido: "Gómez",
  habilidades: [],
  aceptaMensajeriaInterna: true,
};
const usuario = {
  id: "usuario-1",
  email: "fer@mail.com",
  rol: "COLABORADORA",
  actorId: persona.id,
};
const ok = (data, status = 200) => Promise.resolve({ status, data });
const unauthorized = () =>
  Promise.reject({ response: { status: 401, data: {} } });

function Session() {
  const { actor, cargando, ingresar, salir } = useActor();
  if (cargando) return <p>Consultando sesión</p>;
  return (
    <>
      <p>{actor ? `${actor.tipo}:${actor.id}:${actor.nombre}` : "Visitante"}</p>
      <button onClick={() => ingresar("fer@mail.com", "una-clave-segura")}>
        Ingresar
      </button>
      <button onClick={salir}>Salir</button>
    </>
  );
}
const showSession = () =>
  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ActorProvider>
        <Session />
      </ActorProvider>
    </MemoryRouter>,
  );

beforeEach(() => axios.request.mockReset());

test("recupera la sesión de la cookie y trae el nombre de la persona", async () => {
  axios.request.mockImplementation(({ url }) =>
    url === "auth/sesion" ? ok(usuario) : ok(persona),
  );
  showSession();
  expect(screen.getByText("Consultando sesión")).toBeInTheDocument();
  expect(
    await screen.findByText("colaboradora:persona-real:Fer Gómez"),
  ).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: "colaboradores/persona-real" }),
  );
});

test("sin sesión navega como visitante", async () => {
  axios.request.mockImplementation(unauthorized);
  showSession();
  expect(await screen.findByText("Visitante")).toBeInTheDocument();
});

test("ingresa con email y contraseña y sale cerrando la sesión del backend", async () => {
  axios.request.mockImplementation(({ url }) => {
    if (url === "auth/sesion") return unauthorized();
    if (url === "auth/login") return ok(usuario);
    if (url === "auth/logout") return ok("", 204);
    return ok(persona);
  });
  showSession();
  userEvent.click(await screen.findByRole("button", { name: "Ingresar" }));
  expect(
    await screen.findByText("colaboradora:persona-real:Fer Gómez"),
  ).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "auth/login",
      method: "POST",
      data: { email: "fer@mail.com", password: "una-clave-segura" },
    }),
  );

  userEvent.click(screen.getByRole("button", { name: "Salir" }));
  expect(await screen.findByText("Visitante")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: "auth/logout", method: "POST" }),
  );
});

test("rechaza una sesión con un rol desconocido", async () => {
  axios.request.mockImplementation(() => ok({ ...usuario, rol: "ADMIN" }));
  showSession();
  expect(await screen.findByText("Visitante")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledTimes(1);
});
