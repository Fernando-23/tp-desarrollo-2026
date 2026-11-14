import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProjectFilters, { emptyProjectFilters } from "./ProjectFilters";
import { habilidadesService } from "../services/habilidades";

jest.mock("../services/habilidades", () => ({
  habilidadesService: { listar: jest.fn() },
}));
beforeEach(() => {
  habilidadesService.listar.mockReset().mockResolvedValue([
    { codigo: "react", titulo: "React" },
    { codigo: "cypress", titulo: "Cypress" },
  ]);
});

test("prepara todos los filtros y los envía juntos solamente al buscar", async () => {
  const onSearch = jest.fn();
  render(
    <ProjectFilters
      applied={emptyProjectFilters}
      onSearch={onSearch}
      isCollaborator
    />,
  );
  await waitFor(() =>
    expect(habilidadesService.listar).toHaveBeenCalledTimes(1),
  );
  userEvent.type(
    screen.getByRole("searchbox", { name: "Buscar proyectos" }),
    "  Mapa  ",
  );
  userEvent.click(screen.getByText("Todas las habilidades"));
  await screen.findByRole("checkbox", { name: "React" });
  const skillSearch = screen.getByRole("textbox", { name: "Buscar habilidades" });
  userEvent.type(skillSearch, "react");
  userEvent.click(screen.getByText("React", { selector: ".skill-selector-option span" }));
  expect(screen.getByRole("button", { name: "Quitar React" })).toBeInTheDocument();
  userEvent.clear(skillSearch);
  userEvent.type(skillSearch, "cypress");
  userEvent.click(screen.getByText("Cypress", { selector: ".skill-selector-option span" }));
  expect(screen.getByRole("button", { name: "Quitar Cypress" })).toBeInTheDocument();
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Modalidad" }),
    "GRATUITA",
  );
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Ordenar por" }),
    "antiguos",
  );
  userEvent.click(
    screen.getByRole("checkbox", { name: "Con búsqueda abierta" }),
  );
  userEvent.click(
    screen.getByRole("checkbox", { name: "Compatibles conmigo" }),
  );
  expect(onSearch).not.toHaveBeenCalled();
  expect(screen.getByText("Cambios sin aplicar")).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(onSearch).toHaveBeenCalledTimes(1);
  expect(onSearch).toHaveBeenCalledWith({
    q: "Mapa",
    habilidades: ["cypress", "react"],
    modalidad: "GRATUITA",
    orden: "antiguos",
    abiertos: true,
    compatibles: true,
  });
});

test("limpiar y quitar etiquetas solo cambia el borrador; enviar aplica el formulario limpio", async () => {
  const onSearch = jest.fn();
  const applied = {
    ...emptyProjectFilters,
    q: "Mapa",
    habilidades: ["react"],
    modalidad: "GRATUITA",
    compatibles: true,
  };
  render(
    <ProjectFilters applied={applied} onSearch={onSearch} isCollaborator />,
  );
  userEvent.click(await screen.findByRole("button", { name: "Quitar React" }));
  expect(onSearch).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  expect(onSearch).not.toHaveBeenCalled();
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(screen.getByRole("combobox", { name: "Modalidad" })).toHaveValue("");
  expect(
    screen.getByRole("checkbox", { name: "Compatibles conmigo" }),
  ).not.toBeChecked();
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(onSearch).toHaveBeenCalledWith(emptyProjectFilters);
});

test("el envío por teclado usa el formulario y se sincroniza al recuperar filtros aplicados", async () => {
  const onSearch = jest.fn();
  const view = render(
    <ProjectFilters applied={emptyProjectFilters} onSearch={onSearch} />,
  );
  userEvent.click(screen.getByText("Todas las habilidades"));
  await screen.findByRole("checkbox", { name: "React" });
  userEvent.type(screen.getByRole("searchbox"), "Borrador");
  fireEvent.submit(screen.getByRole("form", { name: "Filtros de proyectos" }));
  expect(onSearch).toHaveBeenCalledWith({
    ...emptyProjectFilters,
    q: "Borrador",
  });
  view.rerender(
    <ProjectFilters
      applied={{ ...emptyProjectFilters, q: "Recuperado", orden: "antiguos" }}
      onSearch={onSearch}
    />,
  );
  expect(screen.getByRole("searchbox")).toHaveValue("Recuperado");
  expect(screen.getByRole("combobox", { name: "Ordenar por" })).toHaveValue(
    "antiguos",
  );
  expect(screen.queryByText("Cambios sin aplicar")).toBeNull();
  expect(
    screen.queryByRole("checkbox", { name: "Compatibles conmigo" }),
  ).toBeNull();
});

test("un error de catálogo permite reintentar sin enviar una búsqueda de proyectos", async () => {
  habilidadesService.listar.mockRejectedValueOnce(new Error("Catálogo caído"));
  const onSearch = jest.fn();
  render(<ProjectFilters applied={emptyProjectFilters} onSearch={onSearch} />);
  userEvent.click(screen.getByText("Todas las habilidades"));
  userEvent.click(
    await screen.findByRole("button", { name: "Reintentar habilidades" }),
  );
  expect(
    await screen.findByRole("checkbox", { name: "React" }),
  ).toBeInTheDocument();
  expect(onSearch).not.toHaveBeenCalled();
});

test("buscar una habilidad y seleccionarla solo prepara el filtro; limpiar reinicia también el buscador", async () => {
  const onSearch = jest.fn();
  render(<ProjectFilters applied={emptyProjectFilters} onSearch={onSearch} />);
  userEvent.click(screen.getByText("Todas las habilidades"));
  await screen.findByRole("checkbox", { name: "React" });
  userEvent.type(screen.getByRole("textbox", { name: "Buscar habilidades" }), "REACT");
  expect(screen.queryByRole("checkbox", { name: "Cypress" })).toBeNull();
  userEvent.click(screen.getByRole("checkbox", { name: "React" }));
  expect(onSearch).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(onSearch).toHaveBeenCalledWith({ ...emptyProjectFilters, habilidades: ["react"] });
  userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  userEvent.click(screen.getByText("Todas las habilidades"));
  expect(screen.getByRole("textbox", { name: "Buscar habilidades" })).toHaveValue("");
  expect(screen.getByRole("checkbox", { name: "Cypress" })).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "React" })).not.toBeChecked();
  expect(onSearch).toHaveBeenCalledTimes(1);
});
