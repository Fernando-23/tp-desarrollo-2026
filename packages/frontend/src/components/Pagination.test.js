import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Pagination, { paginasVisibles } from "./Pagination";

test.each([
  [1, 1, [1]],
  [1, 3, [1, 2, 3]],
  [1, 10, [1, 2, "…", 10]],
  [5, 10, [1, "…", 4, 5, 6, "…", 10]],
  [3, 10, [1, 2, 3, 4, "…", 10]],
  [10, 10, [1, "…", 9, 10]],
  [4, 7, [1, 2, 3, 4, 5, 6, 7]],
])("en la página %i de %i muestra %p", (actual, total, esperado) => {
  expect(paginasVisibles(actual, total)).toEqual(esperado);
});

test("no se muestra con una sola página", () => {
  const { container } = render(<Pagination pagina={1} totalPaginas={1} onChange={jest.fn()} />);
  expect(container).toBeEmptyDOMElement();
});

test("marca la página actual y navega con los números y los pasos", () => {
  const onChange = jest.fn();
  render(<Pagination pagina={1} totalPaginas={3} onChange={onChange} label="Páginas" />);
  expect(screen.getByRole("navigation", { name: "Páginas" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Página 1" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("button", { name: /Anterior/ })).toBeDisabled();
  userEvent.click(screen.getByRole("button", { name: "Página 1" }));
  expect(onChange).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Página 3" }));
  userEvent.click(screen.getByRole("button", { name: /Siguiente/ }));
  expect(onChange.mock.calls).toEqual([[3], [2]]);
});

test("en la última página deshabilita Siguiente", () => {
  render(<Pagination pagina={3} totalPaginas={3} onChange={jest.fn()} />);
  expect(screen.getByRole("button", { name: /Siguiente/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /Anterior/ })).toBeEnabled();
});
