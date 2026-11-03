import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PropTypes from "prop-types";
import Layout from "../components/Layout";
import { ActorProvider, useActor } from "../hooks/useActor";
import { colectivosService, proyectosService } from "../services/api";
import ProfilePage from "./ProfilePage";

function AccountSelector({ organization }) {
  const { selectActor } = useActor();
  return (
    <button
      onClick={() =>
        selectActor({
          id: organization.id,
          tipo: "colectivo",
          nombre: organization.nombre,
        })
      }
    >
      Ingresar organización de prueba
    </button>
  );
}
AccountSelector.propTypes = { organization: PropTypes.object.isRequired };

async function setup() {
  const organization = await colectivosService.crear({
    nombre: "Organización original",
    descripcion: "Una causa que construimos en comunidad.",
    tipo: "ong",
    pais: "Argentina",
    provincia: "Buenos Aires",
    ciudad: "Avellaneda",
  });
  render(
    <MemoryRouter
      initialEntries={["/mi-perfil"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ActorProvider>
        <AccountSelector organization={organization} />
        <Routes>
          <Route element={<Layout />}>
            <Route path="mi-perfil" element={<ProfilePage />} />
          </Route>
        </Routes>
      </ActorProvider>
    </MemoryRouter>,
  );
  userEvent.click(screen.getByText("Ingresar organización de prueba"));
  await screen.findByRole("heading", { name: organization.nombre });
  return organization;
}

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test("guarda nombre y descripción, permite quitar ciudad y actualiza la sesión y los proyectos", async () => {
  const organization = await setup();
  const project = await proyectosService.crear({
    colectivoId: organization.id,
    titulo: "Proyecto propio",
    perfiles: [],
  });
  const anotherOrg = await colectivosService.crear({
    nombre: "Otra organización",
  });
  const otherProject = await proyectosService.crear({
    colectivoId: anotherOrg.id,
    titulo: "Proyecto ajeno",
    perfiles: [],
  });
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  expect(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  ).toHaveValue(organization.nombre);
  expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue(
    organization.descripcion,
  );
  expect(screen.getByLabelText("Ciudad (opcional)")).not.toBeRequired();
  expect(screen.queryByRole("textbox", { name: "País" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Provincia" })).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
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
  expect(
    screen.getByText("Los datos de tu colectivo se actualizaron."),
  ).toBeInTheDocument();
  expect(screen.getByText("Hola, Nuevo nombre.")).toBeInTheDocument();
  expect(
    within(
      screen.getByRole("link", { name: /Nuevo nombre Mi colectivo/ }),
    ).getByText("Nuevo nombre"),
  ).toBeInTheDocument();
  expect(await colectivosService.obtener(organization.id)).toMatchObject({
    id: organization.id,
    nombre: "Nuevo nombre",
    descripcion: "Una descripción actualizada.",
    ciudad: null,
    pais: "Argentina",
    provincia: "Buenos Aires",
    tipo: { nombre: "ong" },
  });
  expect(await proyectosService.obtener(project.id)).toMatchObject({
    colectivo: "Nuevo nombre",
  });
  expect(await proyectosService.obtener(otherProject.id)).toMatchObject({
    colectivo: "Otra organización",
  });
  expect(screen.getByText("No informada")).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  expect(screen.getByLabelText("Ciudad (opcional)")).toHaveValue("");
  expect(
    screen.queryByText("Los datos de tu colectivo se actualizaron."),
  ).toBeNull();
});

test("cancelar descarta el borrador sin guardar y mantiene los accesos a proyectos", async () => {
  const organization = await setup();
  const save = jest.spyOn(colectivosService, "actualizar");
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.clear(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
  );
  userEvent.type(
    screen.getByRole("textbox", { name: "Nombre del colectivo" }),
    "Nombre sin guardar",
  );
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(save).not.toHaveBeenCalled();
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

test("un error conserva lo escrito y permite reintentar sin cambiar los campos fijos", async () => {
  const organization = await setup();
  jest
    .spyOn(colectivosService, "actualizar")
    .mockRejectedValueOnce(new Error("No pudimos guardar los cambios."));
  userEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  userEvent.clear(screen.getByLabelText("Ciudad (opcional)"));
  userEvent.type(screen.getByLabelText("Ciudad (opcional)"), "Quilmes");
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No pudimos guardar los cambios.",
  );
  expect(screen.getByLabelText("Ciudad (opcional)")).toHaveValue("Quilmes");
  expect(await colectivosService.obtener(organization.id)).toMatchObject({
    ciudad: "Avellaneda",
  });
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() =>
    expect(screen.queryByRole("form", { name: "Editar colectivo" })).toBeNull(),
  );
  expect(await colectivosService.obtener(organization.id)).toMatchObject({
    ciudad: "Quilmes",
  });
});

test("el mock rechaza cambios de campos fijos y valida antes de guardar", async () => {
  const organization = await colectivosService.crear({
    nombre: "Organización de prueba",
    descripcion: "Descripción de prueba.",
    tipo: "ong",
    pais: "Argentina",
    provincia: "Buenos Aires",
    ciudad: "Avellaneda",
  });
  for (const field of ["pais", "provincia", "tipo", "id"]) {
    expect(() =>
      colectivosService.actualizar(organization.id, { [field]: "otro" }),
    ).toThrow("Solo podés editar nombre, descripción y ciudad.");
  }
  expect(() =>
    colectivosService.actualizar(organization.id, {
      nombre: "   ",
      ciudad: "Quilmes",
    }),
  ).toThrow("El nombre debe tener al menos 3 caracteres.");
  expect(() =>
    colectivosService.actualizar(organization.id, { descripcion: "corta" }),
  ).toThrow("La descripción debe tener al menos 10 caracteres.");
  expect(() =>
    colectivosService.actualizar(organization.id, { ciudad: "ab" }),
  ).toThrow("La ciudad debe tener al menos 3 caracteres o quedar vacía.");
  expect(await colectivosService.obtener(organization.id)).toEqual(
    organization,
  );
});
