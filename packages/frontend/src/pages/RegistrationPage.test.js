import React from "react";
import axios from "axios";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const colectivo = {
  id: "colectivo-nuevo",
  nombre: "Huerta del barrio",
  descripcion: "Cultivamos y compartimos en comunidad.",
  tipo: { nombre: "asamblea" },
  pais: null,
  provincia: null,
  ciudad: null,
};
const persona = {
  id: "persona-nueva",
  nombre: "Ada",
  apellido: "Lovelace",
  habilidades: [{ codigo: "react", titulo: "React" }],
  aceptaMensajeriaInterna: false,
};
const habilidades = [
  { codigo: "react", titulo: "React", descripcion: "Interfaces" },
  { codigo: "node.js", titulo: "Node.js", descripcion: "Servicios" },
];
const ok = (data, status = 200) => Promise.resolve({ status, data });
const reject = (status, message) =>
  Promise.reject({ response: { status, data: { message } } });

// Backend sin sesión inicial; el registro responde según el rol pedido.
function backend({ url, data }) {
  if (url === "auth/sesion") return reject(401, "Necesitás iniciar sesión.");
  if (url === "habilidades") return ok(habilidades);
  if (url === "auth/registro") {
    if (data.email === "usado@mail.com")
      return reject(409, "Ya existe un usuario registrado con ese email.");
    const actorId = data.rol === "COLECTIVO" ? colectivo.id : persona.id;
    return ok(
      { id: "usuario-1", email: data.email, rol: data.rol, actorId },
      201,
    );
  }
  if (url === `colectivos/${colectivo.id}`) return ok(colectivo);
  if (url === `colaboradores/${persona.id}`) return ok(persona);
  return ok([]);
}
const registro = () =>
  axios.request.mock.calls.find(([config]) => config.url === "auth/registro");

// Email de ingreso (no el "Email de contacto" opcional de la persona).
const emailDeIngreso = () => screen.getByLabelText(/^Email \*$/);

async function completarAcceso(email = "huerta@mail.com") {
  userEvent.type(emailDeIngreso(), email);
  userEvent.type(screen.getByLabelText(/^Contraseña/), "una-clave-segura");
}

let scroll;
beforeEach(() => {
  axios.request.mockReset().mockImplementation(backend);
  scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  window.history.replaceState({}, "", "/registro");
});
afterEach(() => scroll.mockRestore());

test("registra un colectivo con su usuario y entra a Mi colectivo", async () => {
  render(<App />);
  userEvent.click(
    await screen.findByRole("button", { name: /Somos un colectivo/ }),
  );
  userEvent.type(
    screen.getByLabelText(/Nombre del colectivo/),
    "Huerta del barrio",
  );
  userEvent.type(
    screen.getByLabelText(/Qué causa los mueve/),
    "Cultivamos y compartimos en comunidad.",
  );
  userEvent.selectOptions(
    screen.getByLabelText(/Tipo de colectivo/),
    "asamblea",
  );
  await completarAcceso();
  userEvent.click(screen.getByRole("button", { name: /Registrar colectivo/ }));

  expect(
    await screen.findByText("Hola, Huerta del barrio."),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/mi-perfil");
  // Una sola request con credenciales y datos; sin los campos opcionales vacíos.
  expect(registro()[0]).toMatchObject({
    method: "POST",
    data: {
      email: "huerta@mail.com",
      password: "una-clave-segura",
      rol: "COLECTIVO",
      colectivo: {
        nombre: "Huerta del barrio",
        descripcion: "Cultivamos y compartimos en comunidad.",
        tipo: "asamblea",
      },
    },
  });
  expect(registro()[0].data.colectivo).not.toHaveProperty("pais");
  expect(
    axios.request.mock.calls.some(([config]) => config.url === "colectivos"),
  ).toBe(false);
});

test("registra una persona colaboradora con habilidades del catálogo real", async () => {
  render(<App />);
  // El label de un campo obligatorio termina en " *".
  userEvent.type(await screen.findByLabelText(/^Nombre( \*)?$/), "Ada");
  userEvent.type(screen.getByLabelText(/^Apellido/), "Lovelace");
  userEvent.click(await screen.findByText("Seleccionar habilidades"));
  userEvent.click(await screen.findByRole("checkbox", { name: "React" }));
  await completarAcceso("ada@mail.com");
  userEvent.click(
    screen.getByRole("button", { name: /Crear perfil de colaboradora/ }),
  );

  expect(await screen.findByText("Hola, Ada Lovelace.")).toBeInTheDocument();
  expect(registro()[0].data).toEqual({
    email: "ada@mail.com",
    password: "una-clave-segura",
    rol: "COLABORADORA",
    persona: {
      nombre: "Ada",
      apellido: "Lovelace",
      pronombres: [],
      aceptaMensajeriaInterna: false,
      habilidades: ["react"],
      mediosDeContacto: [],
    },
  });
});

test("si el email ya está registrado muestra el error y conserva los datos", async () => {
  render(<App />);
  userEvent.click(
    await screen.findByRole("button", { name: /Somos un colectivo/ }),
  );
  userEvent.type(
    screen.getByLabelText(/Nombre del colectivo/),
    "Huerta del barrio",
  );
  userEvent.type(
    screen.getByLabelText(/Qué causa los mueve/),
    "Cultivamos y compartimos en comunidad.",
  );
  await completarAcceso("usado@mail.com");
  userEvent.click(screen.getByRole("button", { name: /Registrar colectivo/ }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ya existe un usuario registrado con ese email.",
  );
  expect(window.location.pathname).toBe("/registro");
  expect(emailDeIngreso()).toHaveValue("usado@mail.com");
  expect(screen.getByLabelText(/Nombre del colectivo/)).toHaveValue(
    "Huerta del barrio",
  );
});
