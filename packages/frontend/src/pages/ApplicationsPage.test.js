import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import {
  colaboradoresService,
  colectivosService,
  postulacionesService,
  proyectosService,
} from "../services/api";
import ApplicationsPage from "./ApplicationsPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));

async function setup({ anonymous = false, limit = 3, skills } = {}) {
  const org = await colectivosService.crear({
    nombre: "Organización de prueba",
  });
  const person = await colaboradoresService.crear({
    nombre: "Identidad privada",
    apellido: "Reservada",
    nombreFantasia: "Alias privado",
    pronombres: ["ella"],
    presentacion: "Presentación privada de la candidata.",
    habilidades: skills || ["react", "javascript", "python"],
    cuentas: [{ tipo: "GITHUB", nombreUsuario: "cuenta-privada" }],
    mediosDeContacto: [{ tipo: "EMAIL", valor: "privado@example.org" }],
  });
  const project = await proyectosService.crear({
    colectivoId: org.id,
    titulo: "Proyecto de evaluación",
    busquedaAbierta: true,
    perfiles: [
      {
        nombre: "Desarrollo frontend",
        habilidadesRequeridas: ["react", "javascript"],
        habilidadesOpcionales: [],
        limiteColaboraciones: limit,
      },
    ],
  });
  const application = await postulacionesService.crear(person.id, {
    proyectoId: project.id,
    perfilId: project.perfiles[0].id,
    esAnonima: anonymous,
  });
  const actor = { id: org.id, tipo: "colectivo" };
  useActor.mockReturnValue({ actor });
  return { actor, application, person, project };
}

function showPage(initialEntry = "/postulaciones") {
  render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ApplicationsPage />
    </MemoryRouter>,
  );
}

afterEach(() => jest.restoreAllMocks());

test.each([false, true])(
  "evalúa habilidades sin identidad y habilita los datos al aceptar (anónima: %s)",
  async (anonymous) => {
    const { actor, person } = await setup({ anonymous });
    const [pending] = await postulacionesService.listar(actor);
    expect(pending).toMatchObject({
      personaId: null,
      personaColaboradora: null,
      resumenEvaluacion: {
        habilidades: [
          { codigo: "javascript", titulo: "JavaScript" },
          { codigo: "react", titulo: "React" },
          { codigo: "python", titulo: "Python" },
        ],
      },
    });
    expect(JSON.stringify(pending)).not.toMatch(
      /Identidad privada|Alias privado|cuenta-privada|privado@example.org/,
    );
    const readPerson = jest.spyOn(colaboradoresService, "obtener");
    const listPeople = jest.spyOn(colaboradoresService, "listar");
    showPage();
    expect(
      await screen.findByText("Cumple 2 de 2 habilidades requeridas."),
    ).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText("JavaScript")).toBeInTheDocument();
    expect(screen.getByText("Python")).toBeInTheDocument();
    expect(
      screen.getByText("Cupo del rol: 0 de 3 ocupados"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Alias privado")).not.toBeInTheDocument();
    expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver perfil" })).toBeNull();
    userEvent.click(
      screen.getByRole("button", { name: "Aceptar postulación" }),
    );
    expect(
      await screen.findByText("Cupo del rol: 1 de 3 ocupado"),
    ).toBeInTheDocument();
    userEvent.click(
      await screen.findByText("Ver datos y contactos de Alias privado"),
    );
    expect(screen.getByText("Identidad privada Reservada")).toBeVisible();
    expect(
      screen.getByText("Presentación privada de la candidata."),
    ).toBeVisible();
    expect(screen.getByText("cuenta-privada")).toBeVisible();
    expect(screen.getByText("privado@example.org")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver perfil" })).toHaveAttribute(
      "href",
      `/comunidad/${person.id}`,
    );
    expect(readPerson).not.toHaveBeenCalled();
    expect(listPeople).not.toHaveBeenCalled();
    jest.spyOn(window, "confirm").mockReturnValue(true);
    userEvent.click(
      screen.getByRole("button", { name: "Desanotar del proyecto" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText("Cupo del rol: 0 de 3 ocupados"),
      ).toBeInTheDocument();
      expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Ver perfil" })).toBeNull();
    });
  },
);

test("muestra habilidades faltantes y permite rechazar sin revelar datos", async () => {
  const { actor } = await setup({ skills: ["react"], limit: null });
  showPage();
  expect(
    await screen.findByText("Cumple 1 de 2 habilidades requeridas."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Habilidades requeridas que no declaró:"),
  ).toBeInTheDocument();
  expect(screen.getByText("Javascript")).toBeInTheDocument();
  expect(
    screen.getByText("Cupo del rol: 0 ocupados · Sin límite"),
  ).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Rechazar" }));
  expect(
    await within(screen.getByRole("article")).findByText("Rechazada"),
  ).toBeInTheDocument();
  const [rejected] = await postulacionesService.listar(actor);
  expect(rejected).toMatchObject({
    estado: "RECHAZADA",
    personaId: null,
    personaColaboradora: null,
  });
  expect(screen.queryByText("privado@example.org")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Ver perfil" })).toBeNull();
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Aceptar postulación" }),
    ).toBeNull(),
  );
});

test("no confunde un resumen ausente con no tener habilidades", async () => {
  const { actor } = await setup();
  const [application] = await postulacionesService.listar(actor);
  const { resumenEvaluacion, ...withoutSummary } = application;
  jest
    .spyOn(postulacionesService, "listar")
    .mockResolvedValue([withoutSummary]);
  showPage();
  expect(
    await screen.findByText("Habilidades no disponibles."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Cumple \d/)).not.toBeInTheDocument();
  expect(screen.queryByText("No declaró habilidades.")).not.toBeInTheDocument();
});

test("distingue una persona sin habilidades declaradas", async () => {
  await setup({ skills: [] });
  showPage();
  expect(
    await screen.findByText("No declaró habilidades."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Cumple 0 de 2 habilidades requeridas."),
  ).toBeInTheDocument();
});

test("combina proyecto y estado, ofrece solo proyectos propios e incluye los que no tienen solicitudes", async () => {
  const { actor, person, project } = await setup();
  const secondProject = await proyectosService.crear({
    colectivoId: actor.id,
    titulo: "Segundo proyecto propio",
    busquedaAbierta: true,
    perfiles: project.perfiles.map(({ id, ...profile }) => profile),
  });
  const secondApplication = await postulacionesService.crear(person.id, {
    proyectoId: secondProject.id,
    perfilId: secondProject.perfiles[0].id,
    esAnonima: false,
  });
  await postulacionesService.revisar(
    actor.id,
    secondApplication.id,
    "aceptacion",
  );
  const emptyProject = await proyectosService.crear({
    colectivoId: actor.id,
    titulo: "Proyecto sin solicitudes",
    perfiles: [],
  });
  const otherOrg = await colectivosService.crear({ nombre: "Otro colectivo" });
  await proyectosService.crear({
    colectivoId: otherOrg.id,
    titulo: "Proyecto de otro colectivo",
    perfiles: [],
  });
  showPage();
  await screen.findByRole("option", { name: secondProject.titulo });
  expect(
    screen.queryByRole("option", { name: "Proyecto de otro colectivo" }),
  ).toBeNull();
  expect(screen.getAllByRole("article")).toHaveLength(2);
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    secondProject.id,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(
    screen.getByRole("heading", { name: secondProject.titulo }),
  ).toBeInTheDocument();
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Estado de la postulación" }),
    "PENDIENTE",
  );
  expect(
    screen.getByText("No hay postulaciones para los filtros seleccionados."),
  ).toBeInTheDocument();
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    "",
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(
    screen.getByRole("heading", { name: project.titulo }),
  ).toBeInTheDocument();
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Estado de la postulación" }),
    "",
  );
  expect(screen.getAllByRole("article")).toHaveLength(2);
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    emptyProject.id,
  );
  expect(screen.queryByRole("article")).toBeNull();
  expect(
    screen.getByText("No hay postulaciones para los filtros seleccionados."),
  ).toBeInTheDocument();
});

test("conserva el proyecto del enlace de revisión y permite volver a todos", async () => {
  const { actor, person, project } = await setup();
  const secondProject = await proyectosService.crear({
    colectivoId: actor.id,
    titulo: "Otro proyecto para revisar",
    busquedaAbierta: true,
    perfiles: project.perfiles.map(({ id, ...profile }) => profile),
  });
  await postulacionesService.crear(person.id, {
    proyectoId: secondProject.id,
    perfilId: secondProject.perfiles[0].id,
    esAnonima: false,
  });
  showPage(`/postulaciones?proyecto=${project.id}`);
  await screen.findByRole("heading", { name: project.titulo });
  expect(screen.getByRole("combobox", { name: "Proyecto" })).toHaveValue(
    project.id,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    "",
  );
  expect(screen.getAllByRole("article")).toHaveLength(2);
});
