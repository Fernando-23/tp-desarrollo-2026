import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CollaboratorCard from "./CollaboratorCard";

const react = { codigo: "react", titulo: "React" };
const node = { codigo: "node.js", titulo: "Node.js" };
const css = { codigo: "css", titulo: "CSS" };
const person = {
  id: "persona", nombreFantasia: "Yacaré", presentacion: "Construyo interfaces para mi comunidad.",
  habilidades: [react, css], aceptaMensajeriaInterna: true,
  mediosDeContacto: [{ tipo: "EMAIL", valor: "no-publicar@example.org" }],
  coincidencia: {
    nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1,
    habilidadesCoincidentes: [react], habilidadesFaltantes: [node],
    habilidadesOpcionalesCoincidentes: [css], cantidadOpcionalesCoincidentes: 1,
  },
};
function mostrar(props = {}) {
  return render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <CollaboratorCard person={person} compatible canMessage detailSearch="proyecto=proyecto&perfil=rol" {...props} />
  </MemoryRouter>);
}

test("separa requeridas, faltantes y opcionales sin mostrar contactos", () => {
  const onMessage = jest.fn();
  mostrar({ onMessage });
  expect(screen.getByText(person.presentacion)).toBeVisible();
  const match = screen.getByRole("region", { name: "Compatibilidad de Yacaré" });
  expect(within(match).getByText("Coincidencia PARCIAL")).toBeVisible();
  expect(within(match).getByText("Cubre 1 de 2 habilidades requeridas.")).toBeVisible();
  expect(within(match).getByText("React")).toBeVisible();
  expect(within(match).getByText("Node.js")).toBeVisible();
  expect(within(match).getByText("Opcionales cubiertas: 1")).toBeVisible();
  expect(within(match).getByText("CSS")).toBeVisible();
  expect(screen.queryByText("no-publicar@example.org")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver perfil" })).toHaveAttribute("href", "/comunidad/persona?proyecto=proyecto&perfil=rol");
  fireEvent.click(screen.getByRole("button", { name: "Enviar mensaje" }));
  expect(onMessage).toHaveBeenCalledTimes(1);
});

test("una coincidencia TOTAL no muestra requeridas faltantes", () => {
  mostrar({ person: { ...person, coincidencia: { ...person.coincidencia, nivel: "TOTAL", cantidadCoincidentes: 2, habilidadesCoincidentes: [react, node], habilidadesFaltantes: [] } } });
  expect(screen.getByText("Coincidencia TOTAL")).toBeVisible();
  expect(screen.queryByText("Requeridas que faltan")).not.toBeInTheDocument();
});

test.each(["mensajería deshabilitada", "búsqueda cerrada"])("deshabilita el envío con explicación: %s", caso => {
  const onMessage = jest.fn();
  mostrar({ onMessage, searchOpen: caso !== "búsqueda cerrada", person: { ...person, aceptaMensajeriaInterna: caso !== "mensajería deshabilitada" } });
  const button = screen.getByRole("button", { name: "Enviar mensaje" });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(onMessage).not.toHaveBeenCalled();
  expect(screen.getByText(caso === "búsqueda cerrada" ? /La búsqueda está cerrada/ : /Esta persona no acepta mensajes internos/)).toBeVisible();
});

test("el directorio general muestra habilidades sin inventar compatibilidad ni ofrecer envío a otros roles", () => {
  mostrar({ compatible: false, canMessage: false });
  expect(screen.getByText("React")).toBeVisible();
  expect(screen.queryByText(/Coincidencia/)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Enviar mensaje" })).not.toBeInTheDocument();
});

test("la selección no se ofrece sin contexto y requiere aceptación de mensajería", () => {
  const onSelect = jest.fn();
  const view = mostrar({ selectable: true, selected: true, onSelect });
  const checkbox = screen.getByRole("checkbox", { name: "Seleccionar a Yacaré" });
  expect(checkbox).toBeChecked();
  fireEvent.click(checkbox);
  expect(onSelect).toHaveBeenCalledTimes(1);
  view.unmount();
  mostrar({ selectable: true, onSelect, person: { ...person, aceptaMensajeriaInterna: false } });
  expect(screen.getByRole("checkbox")).toBeDisabled();
});
