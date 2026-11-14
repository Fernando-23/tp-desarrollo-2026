import React from "react";
import axios from "axios";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { MemoryRouter } from "react-router-dom";
import * as actorHook from "../hooks/useActor";
import ProfilePage from "./ProfilePage";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

let persona, contactos;
const catalogo = [
  { codigo: "react", titulo: "React" },
  { codigo: "node.js", titulo: "Node.js" },
  { codigo: "css", titulo: "CSS" },
];
const base = "colaboradores/persona-real";
const ok = (data, status = 200) =>
  Promise.resolve({ status, data: JSON.parse(JSON.stringify(data)) });

// Backend con una sesión de persona colaboradora; guarda los cambios en memoria.
function backend({ url, method = "GET", data }) {
  if (url === "habilidades") return ok(catalogo);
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
    if (data.habilidades) persona.habilidades = catalogo.filter(h => data.habilidades.includes(h.codigo));
    return ok(persona);
  }
  if (url === `${base}/medios-de-contacto` && method === "GET")
    return ok(contactos);
  if (url === `${base}/medios-de-contacto` && method === "POST") {
    const contacto = { id: `contacto-${contactos.length + 1}`, ...data };
    contactos.push(contacto);
    return ok(contacto, 201);
  }
  if (url.startsWith(`${base}/medios-de-contacto/`) && method === "PATCH") {
    const contacto = contactos.find(c => url.endsWith(c.id));
    Object.assign(contacto, data);
    return ok(contacto);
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
  jest.restoreAllMocks();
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
  expect(llamada(base, "PATCH").data).toEqual({
    nombreFantasia: "AdaDev",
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


const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
const saveProfile = () => screen.getByRole("button", { name: /Guardar mi perfil/ });
const profilePatches = () => axios.request.mock.calls.filter(([config]) => config.url === base && config.method === "PATCH");
async function skillOption(name) {
  const group = await screen.findByRole("group", { name: "¿Qué habilidades querés aportar?" });
  const menu = group.querySelector("details");
  if (!menu.open) userEvent.click(menu.querySelector("summary"));
  return within(group).getByRole("checkbox", { name });
}

test("carga habilidades seleccionadas y no considera un cambio solo de orden", async () => {
  persona.habilidades = catalogo.slice(0, 2);
  render(<App />);
  const react = await skillOption("React");
  expect(react).toBeChecked();
  expect(await skillOption("Node.js")).toBeChecked();
  expect(saveProfile()).toBeDisabled();
  userEvent.click(react);
  expect(saveProfile()).toBeEnabled();
  userEvent.click(react);
  expect(saveProfile()).toBeDisabled();
  expect(profilePatches()).toHaveLength(0);
});

test("guarda únicamente habilidades cambiadas y permite quitar todas", async () => {
  render(<App />);
  const node = await skillOption("Node.js");
  userEvent.click(node);
  userEvent.click(saveProfile());
  await waitFor(() => expect(saveProfile()).toBeDisabled());
  expect(profilePatches()[0][0].data).toEqual({ habilidades: ["react", "node.js"] });
  expect(persona.habilidades.map(h => h.codigo)).toEqual(["react", "node.js"]);
  expect(node).toBeChecked();
  userEvent.click(await skillOption("React"));
  userEvent.click(node);
  userEvent.click(saveProfile());
  await waitFor(() => expect(persona.habilidades).toEqual([]));
  await waitFor(() => expect(saveProfile()).toBeDisabled());
  expect(profilePatches()[1][0].data).toEqual({ habilidades: [] });
  expect(persona.cuentas).toEqual([{ tipo: "GITHUB", nombreUsuario: "ada-dev" }]);
  expect(contactos[0].valor).toBe("ada@mail.com");
});

test("selecciona desde el rectángulo del perfil con el foco en el buscador y guarda la habilidad", async () => {
  render(<App />);
  const node = await skillOption("Node.js");
  const group = screen.getByRole("group", { name: "¿Qué habilidades querés aportar?" });
  const search = within(group).getByRole("textbox", { name: "Buscar habilidades" });
  userEvent.type(search, "node");
  expect(search).toHaveFocus();
  userEvent.click(within(node).getByText("Node.js"));
  expect(group.querySelector("details")).toHaveAttribute("open");
  expect(node).toBeChecked();
  expect(within(group).getByRole("button", { name: "Quitar Node.js" })).toBeInTheDocument();
  expect(saveProfile()).toBeEnabled();
  expect(profilePatches()).toHaveLength(0);
  userEvent.click(saveProfile());
  await waitFor(() => expect(saveProfile()).toBeDisabled());
  expect(profilePatches()[0][0].data).toEqual({ habilidades: ["react", "node.js"] });
  expect(persona.habilidades.map(skill => skill.codigo)).toEqual(["react", "node.js"]);
});

test("un error de habilidades conserva la selección y permite reintentar", async () => {
  axios.request.mockImplementation(config => config.method === "PATCH" ? ok({ message: "Habilidad no encontrada" }, 404) : backend(config));
  render(<App />);
  const node = await skillOption("Node.js");
  userEvent.click(node);
  userEvent.click(saveProfile());
  expect(await screen.findByText("Habilidad no encontrada")).toBeInTheDocument();
  expect(node).toBeChecked();
  expect(saveProfile()).toBeEnabled();
  expect(persona.habilidades.map(h => h.codigo)).toEqual(["react"]);
  axios.request.mockImplementation(backend);
  userEvent.click(saveProfile());
  await waitFor(() => expect(saveProfile()).toBeDisabled());
  expect(profilePatches().map(([config]) => config.data)).toEqual([
    { habilidades: ["react", "node.js"] }, { habilidades: ["react", "node.js"] },
  ]);
});

test("conserva la selección posterior al envío y usa el guardado como nueva base", async () => {
  const pending = deferred();
  axios.request.mockImplementation(config => config.method === "PATCH" ? pending.promise : backend(config));
  render(<App />);
  userEvent.click(await skillOption("Node.js"));
  const save = saveProfile();
  userEvent.click(save);
  userEvent.click(save);
  await waitFor(() => expect(profilePatches()).toHaveLength(1));
  userEvent.click(await skillOption("React"));
  await act(async () => pending.resolve(await backend(profilePatches()[0][0])));
  expect(await skillOption("React")).not.toBeChecked();
  expect(await skillOption("Node.js")).toBeChecked();
  expect(saveProfile()).toBeEnabled();
  axios.request.mockImplementation(backend);
  userEvent.click(saveProfile());
  await waitFor(() => expect(saveProfile()).toBeDisabled());
  expect(profilePatches()[1][0].data).toEqual({ habilidades: ["node.js"] });
});

test("si falla el catálogo conserva habilidades y permite editar los otros datos y reintentar", async () => {
  axios.request.mockImplementation(config => config.url === "habilidades" ? ok({ message: "Catálogo no disponible" }, 500) : backend(config));
  render(<App />);
  expect(await screen.findByText("Catálogo no disponible")).toBeInTheDocument();
  expect(screen.getByText("React")).toBeInTheDocument();
  userEvent.type(screen.getByLabelText(/^Nombre de perfil/), "AdaDev");
  userEvent.click(saveProfile());
  expect(await screen.findByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(profilePatches()[0][0].data).toEqual({ nombreFantasia: "AdaDev" });
  expect(persona.habilidades.map(h => h.codigo)).toEqual(["react"]);
  axios.request.mockImplementation(backend);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await skillOption("React")).toBeChecked();
  expect(saveProfile()).toBeDisabled();
});

test("secuencia habilidades y cuentas sin perder cambios confirmados o borradores", async () => {
  const pending = deferred();
  let firstRequest;
  axios.request.mockImplementation(config => {
    if (config.url === `${base}/cuentas` && config.method === "POST") { firstRequest = config; return pending.promise; }
    return backend(config);
  });
  render(<App />);
  userEvent.type(await screen.findByLabelText(/^Nombre de usuario/), "cuenta-nueva");
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  await waitFor(() => expect(firstRequest).toBeDefined());
  userEvent.click(await skillOption("Node.js"));
  userEvent.click(saveProfile());
  expect(profilePatches()).toHaveLength(0);
  userEvent.type(screen.getByLabelText(/^Presentación/), "Borrador posterior");
  await act(async () => pending.resolve(await backend(firstRequest)));
  await waitFor(() => expect(persona.habilidades.map(h => h.codigo)).toEqual(["react", "node.js"]));
  expect(await screen.findByText("GITHUB · cuenta-nueva")).toBeInTheDocument();
  expect(screen.getByLabelText(/^Presentación/)).toHaveValue("Borrador posterior");
  expect(profilePatches()[0][0].data).toEqual({ habilidades: ["react", "node.js"] });
  expect(await skillOption("Node.js")).toBeChecked();
});

test("usa el perfil confirmado como base y no vuelve a guardar sin cambios", async () => {
  axios.request.mockImplementation(config => {
    if (config.url === base && config.method === "PATCH") {
      Object.assign(persona, config.data, { nombreFantasia: config.data.nombreFantasia.trim() });
      return ok(persona);
    }
    return backend(config);
  });
  render(<App />);
  const alias = await screen.findByLabelText(/^Nombre de perfil/);
  expect(saveProfile()).toBeDisabled();
  userEvent.type(alias, "  AdaDev  ");
  userEvent.click(saveProfile());
  expect(await screen.findByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(alias).toHaveValue("AdaDev");
  expect(saveProfile()).toBeDisabled();
  userEvent.click(saveProfile());
  expect(profilePatches()).toHaveLength(1);
  expect(profilePatches()[0][0].data).toEqual({ nombreFantasia: "  AdaDev  " });
});

test.each([409, 500])("un error %s conserva el borrador y permite reintentar solo lo modificado", async status => {
  axios.request.mockImplementation(config => config.method === "PATCH" ? ok({ message: "No se pudo guardar el perfil" }, status) : backend(config));
  render(<App />);
  const alias = await screen.findByLabelText(/^Nombre de perfil/);
  userEvent.type(alias, "AdaDev");
  userEvent.click(saveProfile());
  expect(await screen.findByText("No se pudo guardar el perfil")).toBeInTheDocument();
  expect(alias).toHaveValue("AdaDev");
  expect(screen.getByText("Hola, Ada Lovelace.")).toBeInTheDocument();
  expect(saveProfile()).toBeEnabled();
  axios.request.mockImplementation(backend);
  userEvent.click(saveProfile());
  expect(await screen.findByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(profilePatches().map(([config]) => config.data)).toEqual([{ nombreFantasia: "AdaDev" }, { nombreFantasia: "AdaDev" }]);
});

test("guardar no borra lo escrito mientras se espera y el siguiente PATCH usa la base confirmada", async () => {
  const pending = deferred();
  axios.request.mockImplementation(config => config.method === "PATCH" ? pending.promise : backend(config));
  render(<App />);
  const alias = await screen.findByLabelText(/^Nombre de perfil/);
  userEvent.type(alias, "AdaDev");
  userEvent.click(saveProfile());
  await waitFor(() => expect(profilePatches()).toHaveLength(1));
  userEvent.clear(alias);
  userEvent.type(alias, "AdaNueva");
  userEvent.type(screen.getByLabelText(/^Presentación/), "Nuevo borrador");
  await act(async () => pending.resolve(await ok({ ...persona, nombreFantasia: "AdaDev" })));
  expect(screen.getByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(alias).toHaveValue("AdaNueva");
  expect(screen.getByLabelText(/^Presentación/)).toHaveValue("Nuevo borrador");
  expect(saveProfile()).toBeEnabled();
  axios.request.mockImplementation(backend);
  userEvent.click(saveProfile());
  expect(await screen.findByText("Hola, AdaNueva.")).toBeInTheDocument();
  expect(profilePatches()[1][0].data).toEqual({ nombreFantasia: "AdaNueva", presentacion: "Nuevo borrador" });
  expect(saveProfile()).toBeDisabled();
});

test.each([true, false])("secuencia perfil y cuentas sin perder guardados ni borradores (perfil primero: %s)", async profileFirst => {
  const pending = deferred();
  let firstRequest;
  axios.request.mockImplementation(config => {
    if (["PATCH", "POST"].includes(config.method) && !firstRequest) {
      firstRequest = config;
      return pending.promise;
    }
    return backend(config);
  });
  render(<App />);
  await screen.findByText("ada@mail.com");
  const sendProfile = () => {
    userEvent.type(screen.getByLabelText(/^Nombre de perfil/), "AdaDev");
    userEvent.click(saveProfile());
  };
  const sendAccount = () => {
    userEvent.type(screen.getByLabelText(/^Nombre de usuario/), "ada-nueva");
    userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  };
  (profileFirst ? sendProfile : sendAccount)();
  await waitFor(() => expect(firstRequest).toBeDefined());
  (profileFirst ? sendAccount : sendProfile)();
  userEvent.type(screen.getByLabelText(/^Presentación/), "Todavía sin guardar");
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "POST"].includes(config.method))).toHaveLength(1);
  await act(async () => pending.resolve(await backend(firstRequest)));
  expect(await screen.findByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(await screen.findByText("GITHUB · ada-nueva")).toBeInTheDocument();
  expect(persona.nombreFantasia).toBe("AdaDev");
  expect(persona.cuentas.some(c => c.nombreUsuario === "ada-nueva")).toBe(true);
  expect(screen.getByLabelText(/^Presentación/)).toHaveValue("Todavía sin guardar");
  expect(saveProfile()).toBeEnabled();
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "POST"].includes(config.method)).map(([config]) => config.url)).toEqual(
    profileFirst ? [base, `${base}/cuentas`] : [`${base}/cuentas`, base],
  );
  userEvent.click(saveProfile());
  await waitFor(() => expect(profilePatches()).toHaveLength(2));
  expect(profilePatches()[1][0].data).toEqual({ presentacion: "Todavía sin guardar" });
});

test("perfil, contacto y cuenta se guardan en orden dentro de la misma pantalla", async () => {
  const pending = deferred();
  let firstRequest;
  axios.request.mockImplementation(config => {
    if (config.url === base && config.method === "PATCH") { firstRequest = config; return pending.promise; }
    return backend(config);
  });
  render(<App />);
  await screen.findByText("ada@mail.com");
  userEvent.type(screen.getByLabelText(/^Nombre de perfil/), "AdaDev");
  userEvent.click(saveProfile());
  await waitFor(() => expect(firstRequest).toBeDefined());
  userEvent.type(screen.getByLabelText(/Dirección de email/), "nuevo@mail.com");
  userEvent.click(screen.getByRole("button", { name: "Agregar contacto" }));
  userEvent.type(screen.getByLabelText(/^Nombre de usuario/), "nueva");
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "POST"].includes(config.method))).toHaveLength(1);
  await act(async () => pending.resolve(await backend(firstRequest)));
  expect(await screen.findByText("nuevo@mail.com")).toBeInTheDocument();
  expect(await screen.findByText("GITHUB · nueva")).toBeInTheDocument();
  expect(screen.getByText("Hola, AdaDev.")).toBeInTheDocument();
  expect(axios.request.mock.calls.filter(([config]) => ["PATCH", "POST"].includes(config.method)).map(([config]) => config.url)).toEqual([
    base, `${base}/medios-de-contacto`, `${base}/cuentas`,
  ]);
});

test("un fallo de perfil conserva el borrador y permite continuar con la cuenta pendiente", async () => {
  const pending = deferred();
  axios.request.mockImplementation(config => config.method === "PATCH" ? pending.promise : backend(config));
  render(<App />);
  userEvent.type(await screen.findByLabelText(/^Nombre de perfil/), "AdaDev");
  userEvent.click(saveProfile());
  await waitFor(() => expect(profilePatches()).toHaveLength(1));
  userEvent.type(screen.getByLabelText(/^Nombre de usuario/), "nueva");
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  expect(llamada(`${base}/cuentas`, "POST")).toBeUndefined();
  await act(async () => pending.resolve(await ok({ message: "No se pudo guardar el perfil" }, 409)));
  expect(await screen.findByText("GITHUB · nueva")).toBeInTheDocument();
  expect(screen.getByLabelText(/^Nombre de perfil/)).toHaveValue("AdaDev");
  expect(screen.getByText("No se pudo guardar el perfil")).toBeInTheDocument();
  expect(screen.getByText("Hola, Ada Lovelace.")).toBeInTheDocument();
});

test("una respuesta de perfil inválida no cambia el saludo ni borra el borrador", async () => {
  axios.request.mockImplementation(config => config.method === "PATCH" ? ok({ ...persona, id: "otra-persona" }) : backend(config));
  render(<App />);
  const alias = await screen.findByLabelText(/^Nombre de perfil/);
  userEvent.type(alias, "AdaDev");
  userEvent.click(saveProfile());
  expect(await screen.findByText(/no devolvió un perfil de persona válido/)).toBeInTheDocument();
  expect(alias).toHaveValue("AdaDev");
  expect(screen.getByText("Hola, Ada Lovelace.")).toBeInTheDocument();
  expect(profilePatches()).toHaveLength(1);
});

test("un contacto con respuesta inválida no reemplaza el guardado ni pierde la edición", async () => {
  axios.request.mockImplementation(config => config.method === "PATCH" ? ok({ id: "otro-contacto", tipo: "EMAIL", valor: "nuevo@mail.com" }) : backend(config));
  render(<App />);
  const row = (await screen.findByText("ada@mail.com")).closest("li");
  userEvent.click(within(row).getByRole("button", { name: "Editar" }));
  const email = screen.getByLabelText(/Dirección de email/);
  userEvent.clear(email);
  userEvent.type(email, "nuevo@mail.com");
  userEvent.click(screen.getByRole("button", { name: "Guardar contacto" }));
  expect(await screen.findByText(/no devolvió el contacto guardado/)).toBeInTheDocument();
  expect(email).toHaveValue("nuevo@mail.com");
  expect(screen.getByText("ada@mail.com")).toBeInTheDocument();
  expect(screen.queryByText("nuevo@mail.com")).toBeNull();
});

test("editar un contacto muestra el valor confirmado por el servidor", async () => {
  axios.request.mockImplementation(config => config.method === "PATCH"
    ? ok({ id: "contacto-1", tipo: "EMAIL", valor: "nuevo@mail.com" }) : backend(config));
  render(<App />);
  const row = (await screen.findByText("ada@mail.com")).closest("li");
  userEvent.click(within(row).getByRole("button", { name: "Editar" }));
  const email = screen.getByLabelText(/Dirección de email/);
  userEvent.clear(email);
  userEvent.type(email, "NUEVO@MAIL.COM");
  userEvent.click(screen.getByRole("button", { name: "Guardar contacto" }));
  expect(await screen.findByText("nuevo@mail.com")).toBeInTheDocument();
  expect(screen.queryByText("ada@mail.com")).toBeNull();
  expect(email).toHaveValue("");
});

test("crear un contacto conserva el siguiente borrador escrito mientras se espera", async () => {
  const pending = deferred();
  axios.request.mockImplementation(config => config.url === `${base}/medios-de-contacto` && config.method === "POST" ? pending.promise : backend(config));
  render(<App />);
  await screen.findByText("ada@mail.com");
  const email = screen.getByLabelText(/Dirección de email/);
  userEvent.type(email, "primero@mail.com");
  userEvent.click(screen.getByRole("button", { name: "Agregar contacto" }));
  await waitFor(() => expect(llamada(`${base}/medios-de-contacto`, "POST")).toBeDefined());
  userEvent.clear(email);
  userEvent.type(email, "siguiente@mail.com");
  await act(async () => pending.resolve(await ok({ id: "contacto-2", tipo: "EMAIL", valor: "primero@mail.com" }, 201)));
  expect(screen.getByText("primero@mail.com")).toBeInTheDocument();
  expect(email).toHaveValue("siguiente@mail.com");
});

test("no permite modificar contactos hasta terminar su lectura inicial", async () => {
  const pending = deferred();
  axios.request.mockImplementation(config => config.url === `${base}/medios-de-contacto` && !config.method ? pending.promise : backend(config));
  render(<App />);
  const email = await screen.findByLabelText(/Dirección de email/);
  userEvent.type(email, "nuevo@mail.com");
  const button = screen.getByRole("button", { name: "Agregar contacto" });
  expect(button).toBeDisabled();
  userEvent.click(button);
  expect(llamada(`${base}/medios-de-contacto`, "POST")).toBeUndefined();
  await act(async () => pending.resolve(await ok(contactos)));
  expect(button).toBeEnabled();
  expect(email).toHaveValue("nuevo@mail.com");
});

test("agregar una cuenta conserva el siguiente usuario escrito durante la petición", async () => {
  const pending = deferred();
  axios.request.mockImplementation(config => config.url === `${base}/cuentas` && config.method === "POST" ? pending.promise : backend(config));
  render(<App />);
  const username = await screen.findByLabelText(/^Nombre de usuario/);
  userEvent.type(username, "primera");
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  await waitFor(() => expect(llamada(`${base}/cuentas`, "POST")).toBeDefined());
  userEvent.clear(username);
  userEvent.type(username, "siguiente");
  await act(async () => pending.resolve(await ok({ ...persona, cuentas: [...persona.cuentas, { tipo: "GITHUB", nombreUsuario: "primera" }] })));
  expect(screen.getByText("GITHUB · primera")).toBeInTheDocument();
  expect(username).toHaveValue("siguiente");
});

test.each(["perfil", "cuenta", "contacto"])("una respuesta tardía de %s no modifica otra sesión", async operation => {
  const pending = deferred();
  const oldActor = { id: persona.id, tipo: "colaboradora", nombre: "Ada Lovelace" };
  const nextPerson = { ...persona, id: "segunda-persona", nombre: "Grace", apellido: "Hopper", cuentas: [] };
  const selectActor = jest.fn();
  const hook = jest.spyOn(actorHook, "useActor").mockReturnValue({ actor: oldActor, selectActor });
  axios.request.mockImplementation(config => {
    if (config.method === "PATCH" || config.method === "POST") return pending.promise;
    if (config.url === "colaboradores/segunda-persona") return ok(nextPerson);
    if (config.url === "colaboradores/segunda-persona/medios-de-contacto") return ok([]);
    return backend(config);
  });
  const view = render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ProfilePage /></MemoryRouter>);
  await screen.findByText("ada@mail.com");
  let oldResponse;
  if (operation === "perfil") {
    userEvent.type(screen.getByLabelText(/^Nombre de perfil/), "AdaDev");
    userEvent.click(saveProfile());
    oldResponse = { ...persona, nombreFantasia: "AdaDev" };
  } else if (operation === "cuenta") {
    userEvent.type(screen.getByLabelText(/^Nombre de usuario/), "cuenta-vieja");
    userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
    oldResponse = { ...persona, cuentas: [...persona.cuentas, { tipo: "GITHUB", nombreUsuario: "cuenta-vieja" }] };
  } else {
    userEvent.type(screen.getByLabelText(/Dirección de email/), "viejo@mail.com");
    userEvent.click(screen.getByRole("button", { name: "Agregar contacto" }));
    oldResponse = { id: "contacto-viejo", tipo: "EMAIL", valor: "viejo@mail.com" };
  }
  await waitFor(() => expect(axios.request.mock.calls.some(([config]) => ["POST", "PATCH"].includes(config.method))).toBe(true));
  if (operation === "perfil") {
    userEvent.type(screen.getByLabelText(/^Nombre de usuario/), "cuenta-en-espera");
    userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  } else {
    userEvent.type(screen.getByLabelText(/^Nombre de perfil/), "AliasEnEspera");
    userEvent.click(saveProfile());
  }
  hook.mockReturnValue({ actor: { id: nextPerson.id, tipo: "colaboradora", nombre: "Grace Hopper" }, selectActor });
  view.rerender(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ProfilePage /></MemoryRouter>);
  const alias = await screen.findByLabelText(/^Nombre de perfil/);
  await waitFor(() => expect(screen.getByLabelText(/^Nombre \*/)).toHaveValue("Grace"));
  userEvent.type(alias, "GraceDraft");
  await act(async () => pending.resolve(await ok(oldResponse)));
  expect(alias).toHaveValue("GraceDraft");
  expect(screen.getByLabelText(/^Apellido/)).toHaveValue("Hopper");
  expect(screen.queryByText("GITHUB · cuenta-vieja")).toBeNull();
  expect(screen.queryByText("viejo@mail.com")).toBeNull();
  expect(selectActor).not.toHaveBeenCalled();
  expect(axios.request.mock.calls.filter(([config]) => ["POST", "PATCH"].includes(config.method))).toHaveLength(1);
});
