import React, { useState } from "react";
import PropTypes from "prop-types";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SkillSelector from "./SkillSelector";

const skills = [
  { codigo: "react", titulo: "Desarrollo Web Réact" },
  { codigo: "node.js", titulo: "Node.js" },
];

function Controlled({ initial = [], onChange = () => {}, ...props }) {
  const [value, setValue] = useState(initial);
  return <SkillSelector label="Habilidades" skills={skills} {...props} value={value}
    onChange={next => { setValue(next); onChange(next); }} />;
}
Controlled.propTypes = { initial: PropTypes.array, onChange: PropTypes.func };

function open(group = screen.getByRole("group", { name: "Habilidades" })) {
  userEvent.click(group.querySelector("summary"));
  return within(group).getByRole("textbox", { name: "Buscar habilidades" });
}

test("busca ignorando tildes, mayúsculas y orden de palabras; conserva selecciones y quita etiquetas", () => {
  const onChange = jest.fn();
  render(<Controlled onChange={onChange} />);
  const input = open();
  userEvent.click(screen.getByRole("checkbox", { name: "Node.js" }));
  userEvent.type(input, " REACT web ");
  expect(screen.queryByRole("checkbox", { name: "Node.js" })).toBeNull();
  expect(screen.getByRole("button", { name: "Quitar Node.js" })).toBeInTheDocument();
  userEvent.click(screen.getByRole("checkbox", { name: "Desarrollo Web Réact" }));
  expect(onChange).toHaveBeenLastCalledWith(["node.js", "react"]);
  userEvent.click(screen.getByRole("button", { name: "Quitar Node.js" }));
  expect(onChange).toHaveBeenLastCalledWith(["react"]);
  userEvent.clear(input);
  expect(screen.getByRole("checkbox", { name: "Node.js" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Desarrollo Web Réact" })).toBeChecked();
});

test("pulsar la fila completa o su nombre alterna la selección una sola vez y permite usar Espacio", () => {
  const onChange = jest.fn();
  render(<Controlled onChange={onChange} />);
  open();
  const option = screen.getByRole("checkbox", { name: "Node.js" });
  const row = option;
  userEvent.click(row);
  expect(option).toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith(["node.js"]);
  userEvent.click(within(row).getByText("Node.js"));
  expect(option).not.toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith([]);
  option.focus();
  userEvent.keyboard(" ");
  expect(option).toBeChecked();
  userEvent.keyboard("{enter}");
  expect(option).not.toBeChecked();
  expect(onChange).toHaveBeenCalledTimes(4);
});

test("seleccionar por el nombre después de escribir conserva el menú abierto y permite seguir seleccionando", () => {
  const onChange = jest.fn();
  render(<Controlled onChange={onChange} />);
  const input = open();
  userEvent.type(input, "node");
  expect(input).toHaveFocus();
  userEvent.click(screen.getByText("Node.js", { selector: ".skill-selector-option span" }));
  expect(input.closest("details")).toHaveAttribute("open");
  expect(screen.getByRole("checkbox", { name: "Node.js" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Quitar Node.js" })).toBeInTheDocument();
  userEvent.clear(input);
  userEvent.click(screen.getByText("Desarrollo Web Réact", { selector: ".skill-selector-option span" }));
  expect(input.closest("details")).toHaveAttribute("open");
  expect(onChange).toHaveBeenLastCalledWith(["node.js", "react"]);
  userEvent.type(input, "node");
  userEvent.click(screen.getByText("Node.js", { selector: ".skill-selector-option span" }));
  expect(input.closest("details")).toHaveAttribute("open");
  expect(screen.queryByRole("button", { name: "Quitar Node.js" })).toBeNull();
  expect(onChange).toHaveBeenLastCalledWith(["react"]);
  expect(onChange).toHaveBeenCalledTimes(3);
});

test("un catálogo de mil habilidades muestra veinte opciones, permite ver más y buscar fuera de ellas", () => {
  const catalog = Array.from({ length: 1000 }, (_, i) => ({ codigo: `h-${i + 1}`, titulo: `Habilidad ${String(i + 1).padStart(4, "0")}` }));
  render(<Controlled skills={catalog} />);
  const input = open();
  expect(screen.getAllByRole("checkbox")).toHaveLength(20);
  expect(screen.queryByRole("checkbox", { name: "Habilidad 0999" })).toBeNull();
  userEvent.click(screen.getByRole("button", { name: "Mostrar más habilidades" }));
  expect(screen.getAllByRole("checkbox")).toHaveLength(40);
  userEvent.type(input, "HABILIDAD 0999");
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  userEvent.click(screen.getByRole("checkbox", { name: "Habilidad 0999" }));
  expect(screen.getByRole("button", { name: "Quitar Habilidad 0999" })).toBeInTheDocument();
  userEvent.clear(input);
  expect(screen.getAllByRole("checkbox")).toHaveLength(20);
  expect(screen.getByRole("button", { name: "Quitar Habilidad 0999" })).toBeInTheDocument();
});

test("Enter al buscar no envía el formulario; Escape cierra y devuelve el foco, y clic exterior cierra", () => {
  const onSubmit = jest.fn(event => event.preventDefault());
  render(<form onSubmit={onSubmit}><Controlled /></form>);
  const group = screen.getByRole("group", { name: "Habilidades" });
  const input = open(group);
  userEvent.type(input, "react{enter}");
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(group.querySelector("details")).not.toHaveAttribute("open");
  expect(group.querySelector("summary")).toHaveFocus();
  open(group);
  userEvent.click(document.body);
  expect(group.querySelector("details")).not.toHaveAttribute("open");
});

test("el clic en un botón exterior se completa antes de cerrar la lista y mover el formulario", () => {
  const onSave = jest.fn();
  render(<><Controlled /><button type="button" onClick={() => onSave(document.querySelector(".skill-selector details").open)}>Guardar</button></>);
  const input = open();
  userEvent.type(input, "node");
  userEvent.click(screen.getByText("Node.js", { selector: ".skill-selector-option span" }));
  userEvent.click(screen.getByRole("button", { name: "Guardar" }));
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(onSave).toHaveBeenCalledWith(true);
  expect(input.closest("details")).not.toHaveAttribute("open");
});

test("mover el foco dentro del selector conserva el menú; Tab hacia otro campo lo cierra", () => {
  render(<><Controlled /><input aria-label="Otro campo" /></>);
  const input = open();
  userEvent.type(input, "node");
  userEvent.tab();
  const option = screen.getByRole("checkbox", { name: "Node.js" });
  expect(option).toHaveFocus();
  expect(input.closest("details")).toHaveAttribute("open");
  userEvent.keyboard(" ");
  expect(option).toBeChecked();
  userEvent.tab();
  expect(screen.getByRole("textbox", { name: "Otro campo" })).toHaveFocus();
  expect(input.closest("details")).not.toHaveAttribute("open");
});

test("distingue ausencia de coincidencias, catálogo vacío, carga y error con reintento sin borrar etiquetas", () => {
  const onRetry = jest.fn();
  const view = render(<SkillSelector label="Habilidades" skills={skills} value={["node.js"]} onChange={() => {}} />);
  const input = open();
  userEvent.type(input, "inexistente");
  expect(screen.getByText("No hay habilidades con ese nombre.")).toBeInTheDocument();
  view.rerender(<SkillSelector label="Habilidades" skills={[]} value={["node.js"]} onChange={() => {}} />);
  expect(screen.getByText("No hay habilidades disponibles en el catálogo.")).toBeInTheDocument();
  view.rerender(<SkillSelector label="Habilidades" skills={[]} value={["node.js"]} onChange={() => {}} loading />);
  expect(screen.getByRole("status")).toHaveTextContent("Cargando habilidades");
  view.rerender(<SkillSelector label="Habilidades" skills={[]} value={["node.js"]} onChange={() => {}} error="Catálogo caído" onRetry={onRetry} />);
  expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las habilidades");
  expect(screen.getByRole("button", { name: "Quitar node.js" })).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Reintentar habilidades" }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test("las instancias comparten comportamiento pero conservan búsquedas y selecciones independientes", () => {
  const required = jest.fn();
  const optional = jest.fn();
  render(<><Controlled label="Requeridas" onChange={required} /><Controlled label="Opcionales" onChange={optional} /></>);
  const first = screen.getByRole("group", { name: "Requeridas" });
  const second = screen.getByRole("group", { name: "Opcionales" });
  userEvent.type(open(first), "React");
  userEvent.click(within(first).getByRole("checkbox", { name: "Desarrollo Web Réact" }));
  const input = open(second);
  expect(input).toHaveValue("");
  userEvent.click(within(second).getByRole("checkbox", { name: "Node.js" }));
  expect(required).toHaveBeenLastCalledWith(["react"]);
  expect(optional).toHaveBeenLastCalledWith(["node.js"]);
  expect(within(first).getByRole("button", { name: "Quitar Desarrollo Web Réact" })).toBeInTheDocument();
  expect(within(second).queryByRole("button", { name: "Quitar Desarrollo Web Réact" })).toBeNull();
});

test("evita selecciones duplicadas y respeta disabled", () => {
  const onChange = jest.fn();
  const view = render(<Controlled initial={["react", "react"]} onChange={onChange} />);
  expect(screen.getAllByRole("button", { name: "Quitar Desarrollo Web Réact" })).toHaveLength(1);
  open();
  userEvent.click(screen.getByRole("checkbox", { name: "Desarrollo Web Réact" }));
  expect(onChange).toHaveBeenLastCalledWith([]);
  view.rerender(<Controlled disabled onChange={onChange} />);
  expect(screen.getByRole("checkbox", { name: "Node.js" })).toBeDisabled();
});
