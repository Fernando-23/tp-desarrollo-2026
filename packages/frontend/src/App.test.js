import React from "react";
import axios from "axios";
import { render, screen } from "@testing-library/react";
import App from "./App";
import { PROYECTOS_POR_PAGINA } from "./pages/ProjectsPage";

jest.mock("axios", () => require("./testUtils/axiosMock").crearAxiosMock());

test("abre el catálogo público desde la raíz y conserva la navegación", async () => {
  axios.request.mockResolvedValue({ status: 200, data: [] });
  const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  window.history.replaceState({}, "", "/");
  try {
    render(<App />);
    expect(
      await screen.findByText("0 proyectos para explorar"),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/proyectos");
    expect(
      screen.getByRole("link", { name: /Explorar proyectos/ }),
    ).toHaveAttribute("href", "/proyectos");
    expect(screen.getByRole("link", { name: /Comunidad/ })).toHaveAttribute(
      "href",
      "/comunidad",
    );
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({ url: `proyectos?orden=recientes&pagina=1&limite=${PROYECTOS_POR_PAGINA}`, signal: expect.anything() }),
    );
  } finally {
    scroll.mockRestore();
  }
});

const colectivo = {
  id: "colectivo-real",
  nombre: "Comedor de prueba",
  descripcion: "Un colectivo que cocina para su barrio.",
  tipo: { nombre: "comedor" },
  pais: null,
  provincia: null,
  ciudad: null,
};

// Responde como el backend con una sesión de colectivo en la cookie.
function conSesionDeColectivo({ url }) {
  if (url === "auth/sesion")
    return Promise.resolve({
      status: 200,
      data: {
        id: "usuario-1",
        email: "colectivo@mail.com",
        rol: "COLECTIVO",
        actorId: colectivo.id,
      },
    });
  if (url === `colectivos/${colectivo.id}`)
    return Promise.resolve({ status: 200, data: colectivo });
  return Promise.resolve({ status: 200, data: [] });
}

test("el colectivo abre Mis proyectos con su consulta HTTP por propietario", async () => {
  axios.request.mockClear().mockImplementation(conSesionDeColectivo);
  const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  window.history.replaceState({}, "", "/mis-proyectos");
  try {
    render(<App />);
    expect(
      await screen.findByText("0 proyectos de tu colectivo"),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/mis-proyectos");
    expect(screen.getByText("Hola, Comedor de prueba.")).toBeInTheDocument();
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "colectivos/colectivo-real/proyectos",
        signal: expect.any(AbortSignal),
      }),
    );
    expect(
      axios.request.mock.calls.some(([config]) => config.url === "proyectos"),
    ).toBe(false);
  } finally {
    scroll.mockRestore();
  }
});

test("sin sesión, una ruta privada espera la consulta y pide ingresar", async () => {
  axios.request
    .mockClear()
    .mockImplementation(({ url }) =>
      url === "auth/sesion"
        ? Promise.reject({ response: { status: 401, data: {} } })
        : Promise.resolve({ status: 200, data: [] }),
    );
  const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  window.history.replaceState({}, "", "/mensajes");
  try {
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: "Ingresá a tu espacio" }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/espacio");
    expect(window.history.state.usr).toEqual({ returnTo: "/mensajes" });
  } finally {
    scroll.mockRestore();
  }
});
