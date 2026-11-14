import React from "react";
import axios from "axios";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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

describe("navegación móvil", () => {
  let media, listeners, matchMediaDescriptor, showModalDescriptor, closeDescriptor;
  beforeEach(() => {
    listeners = new Set();
    media = {
      matches: true,
      addEventListener: jest.fn((type, listener) => listeners.add(listener)),
      removeEventListener: jest.fn((type, listener) => listeners.delete(listener)),
    };
    matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
    Object.defineProperty(window, "matchMedia", { configurable: true, value: jest.fn(() => media) });
    showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
    closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true, value() { this.setAttribute("open", ""); },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true, value() { this.removeAttribute("open"); },
    });
    axios.request.mockImplementation(backend());
  });
  afterEach(() => {
    cleanup();
    if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
    else delete window.matchMedia;
    if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModalDescriptor);
    else delete HTMLDialogElement.prototype.showModal;
    if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "close", closeDescriptor);
    else delete HTMLDialogElement.prototype.close;
  });

  test("la cabecera muestra el nombre y el avatar a su derecha, y mantiene ocultos los enlaces hasta abrir", async () => {
    showLayout();
    const account = await screen.findByRole("link", { name: colectivo.nombre });
    expect(account).toHaveAttribute("href", "/mi-perfil");
    expect(account.lastElementChild).toHaveClass("avatar");
    expect(account.lastElementChild.querySelector("svg")).not.toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    const trigger = screen.getByRole("button", { name: "Abrir menú" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    userEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Menú de navegación" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(within(dialog).getByRole("link", { name: /Mis proyectos/ })).toHaveAttribute("href", "/mis-proyectos");
    expect(within(dialog).getByRole("button", { name: "Cerrar menú" })).toHaveFocus();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(trigger).toHaveFocus();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  test.each(["Comunidad", "Mi colectivo"])("elegir %s cierra el menú y lleva el foco al contenido, incluso en la ruta activa", async label => {
    showLayout();
    await screen.findByRole("link", { name: colectivo.nombre });
    userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    const nav = screen.getByRole("navigation", { name: "Navegación principal" });
    userEvent.click(within(nav).getByRole("link", { name: new RegExp(label) }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(screen.getByText(`Ruta actual: ${label === "Comunidad" ? "/comunidad" : "/mi-perfil"}`)).toBeInTheDocument();
  });

  test("pasar a escritorio restaura la sidebar y el scroll; al volver al celular el menú queda cerrado", async () => {
    showLayout();
    await screen.findByRole("link", { name: colectivo.nombre });
    userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    expect(document.body.style.overflow).toBe("hidden");
    act(() => {
      media.matches = false;
      listeners.forEach(listener => listener(media));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Abrir menú" })).toBeNull();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
    expect(screen.getByText("Hola, Comedor de prueba.")).toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe("hidden");
    act(() => {
      media.matches = true;
      listeners.forEach(listener => listener(media));
    });
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByRole("button", { name: "Abrir menú" })).toHaveAttribute("aria-expanded", "false");
  });

  test.each(["COLABORADORA", null])("respeta las opciones del menú para %p", async rol => {
    axios.request.mockImplementation(({ url }) => {
      if (url === "auth/sesion") return rol ? ok({ ...usuario, rol, actorId: "persona-real" }) : ok({ message: "Sin sesión" }, 401);
      if (url === "colaboradores/persona-real") return ok({ id: "persona-real", nombreFantasia: "Nube", habilidades: [], aceptaMensajeriaInterna: false });
      return ok([]);
    });
    showLayout();
    await screen.findByRole("link", { name: rol ? "Nube" : "Mi espacio" });
    userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    const nav = screen.getByRole("navigation");
    expect(within(nav).queryByRole("link", { name: /Mis proyectos|Integraciones|Solicitudes recibidas/ })).toBeNull();
    expect(within(nav).getByRole("link", { name: /Estadísticas/ })).toBeInTheDocument();
    if (rol) expect(within(nav).getByRole("link", { name: /Mis postulaciones/ })).toBeInTheDocument();
    else expect(within(nav).queryByRole("link", { name: /Mi perfil|Mis postulaciones|Mensajes/ })).toBeNull();
  });
});
