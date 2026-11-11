import React from "react";
import axios from "axios";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Layout from "../components/Layout";
import { ActorProvider } from "../hooks/useActor";
import WorkspacePage from "./WorkspacePage";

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
const reject = (status, message) =>
  Promise.reject({ response: { status, data: { message } } });

// Backend sin sesión inicial; el login acepta solo la contraseña correcta.
function backend({ url, data }) {
  if (url === "auth/sesion") return reject(401, "Necesitás iniciar sesión.");
  if (url === "auth/login")
    return data.password === "clave-correcta"
      ? Promise.resolve({ status: 200, data: usuario })
      : reject(401, "Email o contraseña incorrectos.");
  if (url === `colectivos/${colectivo.id}`)
    return Promise.resolve({ status: 200, data: colectivo });
  return Promise.resolve({ status: 200, data: [] });
}

function CurrentPath() {
  return <p>Ruta actual: {useLocation().pathname}</p>;
}
function showApp(entry) {
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  return render(
    <MemoryRouter
      initialEntries={[entry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ActorProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="espacio" element={<WorkspacePage />} />
            <Route path="*" element={<CurrentPath />} />
          </Route>
        </Routes>
      </ActorProvider>
    </MemoryRouter>,
  );
}
async function login(email, password) {
  userEvent.type(await screen.findByLabelText(/Email/), email);
  userEvent.type(screen.getByLabelText(/Contraseña/), password);
  userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
}

beforeEach(() => axios.request.mockReset().mockImplementation(backend));
afterEach(() => jest.restoreAllMocks());

test("ingresa con email y contraseña y vuelve a la página pendiente", async () => {
  showApp({ pathname: "/espacio", state: { returnTo: "/mensajes" } });
  await login("  comedor@mail.com ", "clave-correcta");

  expect(await screen.findByText("Ruta actual: /mensajes")).toBeInTheDocument();
  expect(screen.getByText("Hola, Comedor de prueba.")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "auth/login",
      method: "POST",
      data: { email: "comedor@mail.com", password: "clave-correcta" },
    }),
  );
});

test("sin página pendiente, el colectivo va a Mis proyectos", async () => {
  showApp("/espacio");
  await login("comedor@mail.com", "clave-correcta");
  expect(
    await screen.findByText("Ruta actual: /mis-proyectos"),
  ).toBeInTheDocument();
});

test("con credenciales inválidas muestra el error y se queda en el formulario", async () => {
  showApp("/espacio");
  await login("comedor@mail.com", "otra-clave");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Email o contraseña incorrectos.",
  );
  expect(
    screen.getByRole("heading", { name: "Ingresá a tu espacio" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/Email/)).toHaveValue("comedor@mail.com");
});

test("Iniciar sesión en la barra guarda la página actual para volver", async () => {
  showApp("/proyectos/proyecto-1");
  userEvent.click(await screen.findByRole("link", { name: "Iniciar sesión" }));
  await login("comedor@mail.com", "clave-correcta");
  expect(
    await screen.findByText("Ruta actual: /proyectos/proyecto-1"),
  ).toBeInTheDocument();
});
