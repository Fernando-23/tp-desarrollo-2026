import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { colaboradoresService, proyectosService } from "../services/api";
import CommunityPage from "./CommunityPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));

const project = {
  id: "proyecto-propio",
  colectivoId: "colectivo-propio",
  titulo: "Proyecto propio",
  estado: "PUBLICADO",
  busquedaAbierta: true,
  perfiles: [{ id: "perfil-react", nombre: "Desarrollo React" }],
};
const person = {
  id: "persona-react",
  nombreFantasia: "Persona de la comunidad",
  habilidades: [{ codigo: "react", titulo: "React" }],
  aceptaMensajeriaInterna: true,
};

function showPage(path = "/comunidad") {
  render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <CommunityPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.spyOn(colaboradoresService, "listar").mockResolvedValue([person]);
  jest
    .spyOn(proyectosService, "listar")
    .mockResolvedValue([
      project,
      {
        ...project,
        id: "proyecto-ajeno",
        colectivoId: "otro-colectivo",
        titulo: "Proyecto ajeno",
      },
    ]);
  jest
    .spyOn(proyectosService, "personasCompatibles")
    .mockResolvedValue([person]);
});
afterEach(() => jest.restoreAllMocks());

test.each([null, { id: "persona-propia", tipo: "colaboradora" }])(
  "muestra la comunidad sin búsqueda de compatibles para el actor %p, incluso con parámetros en la URL",
  async (actor) => {
    useActor.mockReturnValue({
      actor,
      isOrganization: false,
      canManageProject: () => false,
    });
    showPage("/comunidad?proyecto=proyecto-propio&perfil=perfil-react");
    expect(await screen.findByText(person.nombreFantasia)).toBeInTheDocument();
    expect(
      screen.queryByText("Buscar personas compatibles con un perfil"),
    ).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Proyecto" })).toBeNull();
    expect(
      screen.getByRole("searchbox", { name: "Buscar en la comunidad" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Habilidad" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 personas en la comunidad")).toBeInTheDocument();
    expect(proyectosService.listar).not.toHaveBeenCalled();
    expect(proyectosService.personasCompatibles).not.toHaveBeenCalled();
  },
);

test("conserva la búsqueda de compatibles para colectivos con sus proyectos propios", async () => {
  useActor.mockReturnValue({
    actor: { id: "colectivo-propio", tipo: "colectivo" },
    isOrganization: true,
    canManageProject: (value) => value?.colectivoId === "colectivo-propio",
  });
  showPage();
  userEvent.click(
    screen.getByText("Buscar personas compatibles con un perfil"),
  );
  await screen.findByRole("option", { name: project.titulo });
  expect(screen.queryByRole("option", { name: "Proyecto ajeno" })).toBeNull();
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Proyecto" }),
    project.id,
  );
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Perfil necesario" }),
    "perfil-react",
  );
  expect(
    await screen.findByText("1 personas compatibles con el perfil"),
  ).toBeInTheDocument();
  expect(proyectosService.personasCompatibles).toHaveBeenCalledWith(
    project.id,
    "perfil-react",
    expect.anything(),
  );
});
