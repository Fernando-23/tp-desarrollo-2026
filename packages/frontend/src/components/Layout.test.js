import React from "react";
import axios from "axios";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./Layout";
import { ActorProvider } from "../hooks/useActor";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const colectivo = {
  id: "colectivo-real",
  nombre: "Comedor de prueba",
  descripcion: "Un colectivo que cocina para su barrio.",
  tipo: { nombre: "comedor" },
  pais: null,
  provincia: null,
  ciudad: null,
};
const usuario = {
  id: "usuario-1",
  email: "comedor@mail.com",
  rol: "COLECTIVO",
  actorId: colectivo.id,
};
const ok = (data, status = 200) => Promise.resolve({ status, data });

// Backend con una sesión de colectivo; el logout responde según el caso.
const backend =
  (logout = () => ok("", 204)) =>
  ({ url }) => {
    if (url === "auth/sesion") return ok(usuario);
    if (url === "auth/logout") return logout();
    if (url === `colectivos/${colectivo.id}`) return ok(colectivo);
    return ok([]);
  };

function CurrentPath() {
  return <p>Ruta actual: {useLocation().pathname}</p>;
}
function showLayout() {
  return render(
    <MemoryRouter
      initialEntries={["/mi-perfil"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ActorProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="*" element={<CurrentPath />} />
          </Route>
        </Routes>
      </ActorProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  axios.request.mockReset();
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test("sin sesión ofrece iniciar sesión y registrarse", async () => {
  axios.request.mockImplementation(({ url }) =>
    url === "auth/sesion"
      ? Promise.reject({ response: { status: 401, data: {} } })
      : ok([]),
  );
  showLayout();
  expect(
    await screen.findByRole("link", { name: "Iniciar sesión" }),
  ).toHaveAttribute("href", "/espacio");
  expect(screen.getByRole("link", { name: "Registrarme ↗" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Cerrar sesión" })).toBeNull();
});

test("con sesión muestra el nombre y cierra la sesión en el backend", async () => {
  axios.request.mockImplementation(backend());
  showLayout();
  expect(
    await screen.findByText("Hola, Comedor de prueba."),
  ).toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
  expect(
    await screen.findByRole("link", { name: "Iniciar sesión" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Ruta actual: /proyectos")).toBeInTheDocument();
  expect(screen.queryByText("Hola, Comedor de prueba.")).toBeNull();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: "auth/logout", method: "POST" }),
  );
});

test("si el logout falla conserva la sesión y muestra el error", async () => {
  axios.request.mockImplementation(
    backend(() => Promise.reject(new Error("Network Error"))),
  );
  showLayout();
  userEvent.click(await screen.findByRole("button", { name: "Cerrar sesión" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No pudimos conectar con el servidor.",
  );
  expect(screen.getByText("Hola, Comedor de prueba.")).toBeInTheDocument();
  expect(screen.getByText("Ruta actual: /mi-perfil")).toBeInTheDocument();
});
