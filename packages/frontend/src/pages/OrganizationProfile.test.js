import React from "react";
import axios from "axios";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Layout from "../components/Layout";
import { ActorProvider, useActor } from "../hooks/useActor";
import { colectivosService as colectivosMock } from "../services/api";
import ProfilePage from "./ProfilePage";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));
let organization, other;
const path = "colectivos/colectivo-real";
const response = (data, status = 200) => ({
  status,
  data: JSON.parse(JSON.stringify(data)),
});
function defaultRequest({ url, method, data }) {
  // La sesión se elige con AccountSelector; el backend no tiene una iniciada.
  if (url === "auth/sesion")
    return Promise.reject({
      response: response({ message: "Sin sesión" }, 401),
    });
  const target =
    url === path ? organization : url === "colectivos/otro-real" ? other : null;
  if (!target) throw new Error(`Petición inesperada: ${url}`);
  if (method === "PATCH") Object.assign(target, data);
  return Promise.resolve(response(target));
}
function AccountSelector() {
  const { selectActor } = useActor();
  return (
    <>
      <button
        onClick={() =>
          selectActor({
            id: "colectivo-real",
            tipo: "colectivo",
            nombre: "Nombre local anterior",
          })
        }
      >
        Ingresar organización de prueba
      </button>
      <button
        onClick={() =>
          selectActor({
            id: "otro-real",
            tipo: "colectivo",
            nombre: "Otro nombre local",
          })
        }
      >
        Cambiar de organización
      </button>
    </>
  );
}
function showPage() {
  return render(
    <MemoryRouter
      initialEntries={["/mi-perfil"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ActorProvider>
        <AccountSelector />
        <Routes>
          <Route element={<Layout />}>
            <Route path="mi-perfil" element={<ProfilePage />} />
          </Route>
        </Routes>
      </ActorProvider>
    </MemoryRouter>,
  );
}
async function setup() {
  const view = showPage();
  userEvent.click(screen.getByText("Ingresar organización de prueba"));
  await screen.findByRole("heading", { name: organization.nombre });
  return view;
}
const apiCalls = () =>
  axios.request.mock.calls.filter(([config]) => config.url !== "auth/sesion");
const patches = () =>
  axios.request.mock.calls.filter(([config]) => config.method === "PATCH");
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  organization = {
    id: "colectivo-real",
    nombre: "Organización original",
    descripcion: "Una causa que construimos en comunidad.",
    tipo: { nombre: "ong" },
    pais: "argentina",
    provincia: "buenos_aires",
    ciudad: "Avellaneda",
    proyectos: [],
  };
  other = { ...organization, id: "otro-real", nombre: "Otra organización" };
  axios.request.mockImplementation(defaultRequest);
});
afterEach(() => jest.restoreAllMocks());

test("carga el colectivo real y sincroniza el nombre sin generar un bucle de GET", async () => {
  const readMock = jest.spyOn(colectivosMock, "obtener");
  await setup();
  expect(
    await screen.findByText("Hola, Organización original."),
  ).toBeInTheDocument();
  expect(screen.getByText("Argentina")).toBeInTheDocument();
  expect(screen.getByText("Buenos Aires")).toBeInTheDocument();
  expect(apiCalls()).toHaveLength(1);
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: path, signal: expect.any(AbortSignal) }),
  );
  expect(readMock).not.toHaveBeenCalled();
});

test("guarda los tres campos por HTTP, quita ciudad y actualiza encabezado y sidebar", async () => {
  const saveMock = jest.spyOn(colectivosMock, "actualizar");
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  expect(screen.getByRole("combobox", { name: "Red social" })).toBeInTheDocument();
  expect(screen.queryByRole("textbox", { name: "País" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Provincia" })).toBeNull();
  userEvent.clear(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  );
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    "  Nuevo nombre  ",
  );
  userEvent.clear(screen.getByRole("textbox", { name: "Descripción" }));
  userEvent.type(
    screen.getByRole("textbox", { name: "Descripción" }),
    "  Una descripción actualizada.  ",
  );
  userEvent.clear(screen.getByLabelText("Ciudad (opcional)"));
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(
    await screen.findByRole("heading", { name: "Nuevo nombre" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Hola, Nuevo nombre.")).toBeInTheDocument();
  expect(
    within(
      screen.getByRole("link", { name: /Nuevo nombre Mi colectivo/ }),
    ).getByText("Nuevo nombre"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Los datos de tu colectivo se actualizaron."),
  ).toBeInTheDocument();
  expect(screen.getByText("No informada")).toBeInTheDocument();
  expect(patches()[0][0]).toMatchObject({
    url: path,
    headers: { "Content-Type": "application/json" },
    data: {
      nombre: "Nuevo nombre",
      descripcion: "Una descripción actualizada.",
      ciudad: null,
    },
  });
  expect(organization).toMatchObject({
    id: "colectivo-real",
    tipo: { nombre: "ong" },
    pais: "argentina",
    provincia: "buenos_aires",
  });
  expect(other.nombre).toBe("Otra organización");
  expect(apiCalls().filter(([config]) => !config.method)).toHaveLength(2);
  expect(saveMock).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  expect(screen.getByLabelText("Ciudad (opcional)")).toHaveValue("");
  expect(
    screen.queryByText("Los datos de tu colectivo se actualizaron."),
  ).toBeNull();
});

test("solo envía campos modificados y deshabilita guardar si no hay cambios", async () => {
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  expect(
    screen.getByRole("button", { name: "Guardar cambios" }),
  ).toBeDisabled();
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    "   ",
  );
  expect(
    screen.getByRole("button", { name: "Guardar cambios" }),
  ).toBeDisabled();
  userEvent.clear(screen.getByLabelText("Ciudad (opcional)"));
  userEvent.type(screen.getByLabelText("Ciudad (opcional)"), "  Quilmes  ");
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Quilmes")).toBeInTheDocument();
  expect(patches()[0][0].data).toEqual({ ciudad: "Quilmes" });
});

test("cancelar descarta el borrador, no guarda y conserva accesos a proyectos", async () => {
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.clear(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  );
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    "Sin guardar",
  );
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(patches()).toHaveLength(0);
  expect(
    screen.getByRole("heading", { name: organization.nombre }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /Crear un proyecto/ }),
  ).toHaveAttribute("href", "/proyectos/nuevo");
  expect(
    screen.getByRole("link", { name: "Ver mis proyectos" }),
  ).toHaveAttribute("href", "/mis-proyectos");
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  expect(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  ).toHaveValue(organization.nombre);
});

test("un error HTTP conserva el borrador y permite reintentar sin tocar campos fijos", async () => {
  let reject = true;
  axios.request.mockImplementation((config) =>
    config.method === "PATCH" && reject
      ? Promise.resolve(
          response({ message: "No pudimos guardar los cambios" }, 500),
        )
      : defaultRequest(config),
  );
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.clear(screen.getByLabelText("Ciudad (opcional)"));
  userEvent.type(screen.getByLabelText("Ciudad (opcional)"), "Quilmes");
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(
    await screen.findByText("No pudimos guardar los cambios"),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Ciudad (opcional)")).toHaveValue("Quilmes");
  expect(organization.ciudad).toBe("Avellaneda");
  reject = false;
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Quilmes")).toBeInTheDocument();
});

test("valida texto recortado antes de enviar", async () => {
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.clear(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  );
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    "   a   ",
  );
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(
    await screen.findByText("El nombre debe tener al menos 3 caracteres."),
  ).toBeInTheDocument();
  expect(patches()).toHaveLength(0);
});

test("bloquea campos, Cancelar y doble envío mientras espera", async () => {
  let finish;
  axios.request.mockImplementation((config) =>
    config.method === "PATCH"
      ? new Promise((resolve) => {
          finish = () => {
            Object.assign(organization, config.data);
            resolve(response(organization));
          };
        })
      : defaultRequest(config),
  );
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    " actualizado",
  );
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  ).toBeDisabled();
  expect(screen.getByRole("textbox", { name: "Descripción" })).toBeDisabled();
  expect(screen.getByLabelText("Ciudad (opcional)")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  userEvent.click(screen.getByRole("button", { name: "Guardando…" }));
  await act(async () => finish());
  expect(
    await screen.findByRole("heading", {
      name: "Organización original actualizado",
    }),
  ).toBeInTheDocument();
  expect(patches()).toHaveLength(1);
});

test("el nombre persistido reaparece al volver a montar la vista", async () => {
  const view = await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    " actualizado",
  );
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await screen.findByRole("heading", {
    name: "Organización original actualizado",
  });
  view.unmount();
  await setup();
  expect(
    await screen.findByText("Hola, Organización original actualizado."),
  ).toBeInTheDocument();
});

test.each([null, { id: "otro-id" }])(
  "contrato inválido %p se informa sin formulario mock",
  async (data) => {
    axios.request.mockResolvedValue(response(data));
    showPage();
    userEvent.click(screen.getByText("Ingresar organización de prueba"));
    expect(
      await screen.findByText(/datos del colectivo en un formato válido/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar datos" })).toBeNull();
  },
);

test("un 404 conserva el error real y ofrece reintento", async () => {
  axios.request.mockResolvedValue(
    response({ message: "Colectivo no encontrado" }, 404),
  );
  showPage();
  userEvent.click(screen.getByText("Ingresar organización de prueba"));
  expect(
    await screen.findByText("Colectivo no encontrado"),
  ).toBeInTheDocument();
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByRole("heading", { name: organization.nombre }),
  ).toBeInTheDocument();
});

test("cambiar de actor aborta la carga anterior y descarta su respuesta tardía", async () => {
  let first;
  axios.request.mockImplementation((config) =>
    config.url === path
      ? new Promise((resolve) => {
          first = { signal: config.signal, resolve };
        })
      : defaultRequest(config),
  );
  showPage();
  userEvent.click(screen.getByText("Ingresar organización de prueba"));
  await waitFor(() => expect(first).toBeDefined());
  userEvent.click(screen.getByText("Cambiar de organización"));
  expect(
    await screen.findByRole("heading", { name: other.nombre }),
  ).toBeInTheDocument();
  expect(first.signal.aborted).toBe(true);
  await act(async () => first.resolve(response(organization)));
  expect(
    screen.queryByRole("heading", { name: organization.nombre }),
  ).toBeNull();
  expect(
    await screen.findByText("Hola, Otra organización."),
  ).toBeInTheDocument();
});

test("un PATCH tardío no altera al nuevo actor ni muestra éxito al cambiar de cuenta", async () => {
  let finish;
  axios.request.mockImplementation((config) =>
    config.method === "PATCH"
      ? new Promise((resolve) => {
          finish = () => resolve(response({ ...organization, ...config.data }));
        })
      : defaultRequest(config),
  );
  await setup();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    " actualizado",
  );
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  userEvent.click(screen.getByText("Cambiar de organización"));
  expect(
    await screen.findByRole("heading", { name: other.nombre }),
  ).toBeInTheDocument();
  await act(async () => finish());
  expect(
    await screen.findByText("Hola, Otra organización."),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Los datos de tu colectivo se actualizaron."),
  ).toBeNull();
});
