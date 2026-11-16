import React from "react";
import axios from "axios";
import { cleanup, render, screen, within } from "@testing-library/react";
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

describe("acciones del ingreso y recuperación de contraseña", () => {
  let showModalDescriptor, closeDescriptor;
  beforeEach(() => {
    showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
    closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true, value() { this.setAttribute("open", ""); },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true, value() { this.removeAttribute("open"); },
    });
  });
  afterEach(() => {
    cleanup(); // desmonta el diálogo antes de restaurar showModal y close
    if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModalDescriptor);
    else delete HTMLDialogElement.prototype.showModal;
    if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "close", closeDescriptor);
    else delete HTMLDialogElement.prototype.close;
  });

  test("Crear mi perfil reemplaza a Seguir explorando y lleva al registro", async () => {
    showApp("/espacio");
    const crear = await screen.findByRole("link", { name: "Crear mi perfil" });
    expect(screen.queryByText("Seguir explorando")).toBeNull();
    expect(screen.getAllByRole("link", { name: "Crear mi perfil" })).toHaveLength(1);
    userEvent.click(crear);
    expect(await screen.findByText("Ruta actual: /registro")).toBeInTheDocument();
  });

  test("el ojo muestra y oculta la contraseña", async () => {
    showApp("/espacio");
    const password = await screen.findByLabelText(/Contraseña/);
    userEvent.type(password, "secreta");
    expect(password).toHaveAttribute("type", "password");
    userEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveValue("secreta");
    const ocultar = screen.getByRole("button", { name: "Ocultar contraseña" });
    expect(ocultar).toHaveAttribute("aria-pressed", "true");
    userEvent.click(ocultar);
    expect(password).toHaveAttribute("type", "password");
  });

  test("¿Olvidaste tu contraseña? abre el diálogo con el email cargado y confirma con un aviso", async () => {
    showApp("/espacio");
    userEvent.type(await screen.findByLabelText(/Email/), " comedor@mail.com ");
    userEvent.click(screen.getByRole("button", { name: "¿Olvidaste tu contraseña?" }));

    const dialog = screen.getByRole("dialog", { name: "Restablecer contraseña" });
    expect(within(dialog).getByLabelText(/Email/)).toHaveValue("comedor@mail.com");
    userEvent.click(within(dialog).getByRole("button", { name: "Enviar recuperación" }));

    expect(
      await screen.findByText(/vas a recibir un enlace para restablecer tu contraseña/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({ url: "auth/recuperacion", method: "POST", data: { email: "comedor@mail.com" } }),
    );
    expect(axios.request).not.toHaveBeenCalledWith(expect.objectContaining({ url: "auth/login" }));
  });

  test("si el pedido falla, el error queda en el diálogo abierto", async () => {
    axios.request.mockImplementation((config) =>
      config.url === "auth/recuperacion" ? reject(400, "El email no es válido") : backend(config));
    showApp("/espacio");
    userEvent.click(await screen.findByRole("button", { name: "¿Olvidaste tu contraseña?" }));
    const dialog = screen.getByRole("dialog", { name: "Restablecer contraseña" });
    userEvent.type(within(dialog).getByLabelText(/Email/), "comedor@mail.com");
    userEvent.click(within(dialog).getByRole("button", { name: "Enviar recuperación" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("El email no es válido");
    expect(screen.getByRole("dialog", { name: "Restablecer contraseña" })).toBeInTheDocument();
  });

  test("Cancelar cierra el diálogo sin enviar nada", async () => {
    showApp("/espacio");
    userEvent.click(await screen.findByRole("button", { name: "¿Olvidaste tu contraseña?" }));
    // Sonner guarda los avisos en un store global: se compara contra lo que ya había.
    const avisosPrevios = screen.queryAllByText(/vas a recibir un enlace/).length;
    const dialog = screen.getByRole("dialog", { name: "Restablecer contraseña" });
    userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryAllByText(/vas a recibir un enlace/)).toHaveLength(avisosPrevios);
    expect(axios.request).not.toHaveBeenCalledWith(expect.objectContaining({ url: "auth/recuperacion" }));
    expect(screen.getByRole("button", { name: "¿Olvidaste tu contraseña?" })).toHaveFocus();
  });
});
