import React from "react";
import axios from "axios";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

let persona, contactos;
const base = "colaboradores/persona-real";
const ok = (data, status = 200) =>
  Promise.resolve({ status, data: JSON.parse(JSON.stringify(data)) });

// Backend con una sesión de persona colaboradora; guarda los cambios en memoria.
function backend({ url, method = "GET", data }) {
  if (url === "auth/sesion")
    return ok({
      id: "usuario-1",
      email: "ada@mail.com",
      rol: "COLABORADORA",
      actorId: persona.id,
    });
  if (url === base && method === "GET") return ok(persona);
  if (url === base && method === "PATCH") {
    Object.assign(persona, data);
    return ok(persona);
  }
  if (url === `${base}/medios-de-contacto` && method === "GET")
    return ok(contactos);
  if (url === `${base}/medios-de-contacto` && method === "POST") {
    const contacto = { id: `contacto-${contactos.length + 1}`, ...data };
    contactos.push(contacto);
    return ok(contacto, 201);
  }
  if (url.startsWith(`${base}/medios-de-contacto/`) && method === "DELETE") {
    contactos = contactos.filter((c) => !url.endsWith(c.id));
    return ok("", 204);
  }
  if (url === `${base}/cuentas` && method === "POST") {
    persona.cuentas.push(data);
    return ok(persona);
  }
  if (url.startsWith(`${base}/cuentas/`) && method === "DELETE") {
    persona.cuentas = persona.cuentas.filter(
      (c) => !url.endsWith(`/${c.tipo}/${c.nombreUsuario}`),
    );
    return ok(persona);
  }
  return ok([]);
}
const llamada = (url, method) =>
  axios.request.mock.calls.find(
    ([config]) => config.url === url && config.method === method,
  )?.[0];

let scroll, confirm;
beforeEach(() => {
  persona = {
    id: "persona-real",
    nombre: "Ada",
    apellido: "Lovelace",
    nombreFantasia: null,
    presentacion: null,
    pronombres: [],
    aceptaMensajeriaInterna: false,
    cuentas: [{ tipo: "GITHUB", nombreUsuario: "ada-dev" }],
    habilidades: [{ codigo: "react", titulo: "React" }],
  };
  contactos = [{ id: "contacto-1", tipo: "EMAIL", valor: "ada@mail.com" }];
  axios.request.mockReset().mockImplementation(backend);
  scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
  window.history.replaceState({}, "", "/mi-perfil");
});
afterEach(() => {
  scroll.mockRestore();
  confirm.mockRestore();
});

test("carga el perfil y los contactos de la persona desde el backend", async () => {
  render(<App />);
  expect(
    await screen.findByRole("heading", { name: "Sobre vos" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/^Apellido/)).toHaveValue("Lovelace");
  expect(await screen.findByText("ada@mail.com")).toBeInTheDocument();
  expect(screen.getByText("GITHUB · ada-dev")).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: base }),
  );
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: `${base}/medios-de-contacto` }),
  );
});

test("guarda los datos personales con PATCH y actualiza el saludo", async () => {
  render(<App />);
  const nombre = await screen.findByLabelText(/^Nombre de perfil/);
  userEvent.type(nombre, "AdaDev");
  userEvent.click(screen.getByRole("button", { name: /Guardar mi perfil/ }));

  expect(await screen.findByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(llamada(base, "PATCH").data).toMatchObject({
    nombreFantasia: "AdaDev",
    nombre: "Ada",
    apellido: "Lovelace",
  });
});

test("agrega y elimina medios de contacto en el backend", async () => {
  render(<App />);
  await screen.findByText("ada@mail.com");
  userEvent.type(screen.getByLabelText(/Dirección de email/), "otro@mail.com");
  userEvent.click(screen.getByRole("button", { name: "Agregar contacto" }));
  expect(await screen.findByText("otro@mail.com")).toBeInTheDocument();
  expect(llamada(`${base}/medios-de-contacto`, "POST").data).toEqual({
    tipo: "EMAIL",
    valor: "otro@mail.com",
  });

  const fila = screen.getByText("ada@mail.com").closest("li");
  userEvent.click(within(fila).getByRole("button", { name: "Eliminar" }));
  expect(
    await screen.findByText("Medio de contacto eliminado."),
  ).toBeInTheDocument();
  expect(
    llamada(`${base}/medios-de-contacto/contacto-1`, "DELETE"),
  ).toBeDefined();
});

test("agrega y quita cuentas de desarrollo en el backend", async () => {
  render(<App />);
  userEvent.type(await screen.findByLabelText(/^Nombre de usuario/), "ada-lab");
  userEvent.selectOptions(screen.getByLabelText(/^Plataforma/), "GITLAB");
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  expect(await screen.findByText("GITLAB · ada-lab")).toBeInTheDocument();
  expect(llamada(`${base}/cuentas`, "POST").data).toEqual({
    tipo: "GITLAB",
    nombreUsuario: "ada-lab",
  });

  const fila = screen.getByText("GITHUB · ada-dev").closest("li");
  userEvent.click(within(fila).getByRole("button", { name: "Quitar cuenta" }));
  await waitFor(() =>
    expect(screen.queryByText("GITHUB · ada-dev")).toBeNull(),
  );
  expect(screen.getByText("GITLAB · ada-lab")).toBeInTheDocument();
  expect(llamada(`${base}/cuentas/GITHUB/ada-dev`, "DELETE")).toBeDefined();
});
