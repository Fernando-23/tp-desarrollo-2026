import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfileCarousel from "./ProfileCarousel";

const perfil = (id, nombre, extra = {}) => ({
  id,
  nombre,
  cantidadHoras: 4,
  unidadCompromiso: "HORAS_SEMANALES",
  modalidadesColaboracion: ["GRATUITA"],
  cuposDisponibles: 1,
  ...extra,
});
const perfiles = [
  perfil("a", "React dev"),
  perfil("b", "Javascript dev"),
  perfil("c", "Diseño UX"),
];
const slide = (nombre) => screen.getByText(nombre).closest(".profile-carousel__slide");
const visible = (nombre) => !slide(nombre).hasAttribute("inert");

test("muestra un perfil por vez y navega en círculo con las flechas", () => {
  render(<ProfileCarousel profiles={perfiles} projectTitle="Mapa solidario" />);
  expect(screen.getByRole("region", { name: "Perfiles de Mapa solidario" }))
    .toHaveAttribute("aria-roledescription", "carrusel");
  expect(visible("React dev")).toBe(true);
  expect(visible("Javascript dev")).toBe(false);
  expect(slide("Javascript dev")).toHaveAttribute("aria-hidden", "true");

  userEvent.click(screen.getByRole("button", { name: "Perfil siguiente" }));
  expect(visible("Javascript dev")).toBe(true);
  expect(visible("React dev")).toBe(false);
  expect(screen.getByText("Perfil 2 de 3: Javascript dev")).toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Perfil anterior" }));
  userEvent.click(screen.getByRole("button", { name: "Perfil anterior" }));
  expect(visible("Diseño UX")).toBe(true);
});

test("los puntos indican el perfil actual y permiten saltar a cualquiera", () => {
  render(<ProfileCarousel profiles={perfiles} projectTitle="Mapa solidario" />);
  const tercero = screen.getByRole("button", { name: "Ver perfil 3 de 3: Diseño UX" });
  expect(screen.getByRole("button", { name: "Ver perfil 1 de 3: React dev" }))
    .toHaveAttribute("aria-current", "true");
  expect(tercero).not.toHaveAttribute("aria-current");

  userEvent.click(tercero);
  expect(tercero).toHaveAttribute("aria-current", "true");
  expect(visible("Diseño UX")).toBe(true);
});

test("las flechas del teclado también cambian de perfil", () => {
  render(<ProfileCarousel profiles={perfiles} projectTitle="Mapa solidario" />);
  const siguiente = screen.getByRole("button", { name: "Perfil siguiente" });
  fireEvent.keyDown(siguiente, { key: "ArrowRight" });
  expect(visible("Javascript dev")).toBe(true);
  fireEvent.keyDown(siguiente, { key: "ArrowLeft" });
  expect(visible("React dev")).toBe(true);
});

test("con un solo perfil no muestra controles ni se anuncia como carrusel", () => {
  render(<ProfileCarousel profiles={[perfiles[0]]} projectTitle="Mapa solidario" />);
  expect(screen.getByText("React dev")).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByRole("region", { name: "Perfiles de Mapa solidario" }))
    .not.toHaveAttribute("aria-roledescription");
});

test("sin perfiles no renderiza nada", () => {
  const { container } = render(<ProfileCarousel profiles={[]} projectTitle="Mapa solidario" />);
  expect(container).toBeEmptyDOMElement();
});

test("si la lista se achica, el perfil actual no queda fuera de rango", () => {
  const { rerender } = render(<ProfileCarousel profiles={perfiles} projectTitle="Mapa solidario" />);
  userEvent.click(screen.getByRole("button", { name: "Ver perfil 3 de 3: Diseño UX" }));
  rerender(<ProfileCarousel profiles={perfiles.slice(0, 2)} projectTitle="Mapa solidario" />);
  expect(visible("Javascript dev")).toBe(true);
});
