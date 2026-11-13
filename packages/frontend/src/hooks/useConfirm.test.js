import React, { StrictMode, useLayoutEffect } from "react";
import PropTypes from "prop-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useConfirm } from "./useConfirm";

function Harness({ scope, expose }) {
  const { confirm, dialog } = useConfirm(scope);
  useLayoutEffect(() => { expose(confirm); }, [confirm, expose]);
  return <><button type="button">Abrir</button>{dialog}</>;
}
Harness.propTypes = { scope: PropTypes.string, expose: PropTypes.func.isRequired };

const config = { title: "Confirmar baja", message: "Se dará de baja esta participación.", warning: "Esta baja es permanente.", confirmLabel: "Dar de baja" };
let ask, expose, showModalDescriptor, closeDescriptor;
beforeEach(() => {
  expose = fn => { ask = fn; };
  showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value() { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value() { this.removeAttribute("open"); } });
});
afterEach(() => {
  jest.restoreAllMocks();
  if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModalDescriptor);
  else delete HTMLDialogElement.prototype.showModal;
  if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "close", closeDescriptor);
  else delete HTMLDialogElement.prototype.close;
});
function open(options = config) {
  screen.getByRole("button", { name: "Abrir" }).focus();
  let result;
  act(() => { result = ask(options); });
  return result;
}
const pointerDown = (target, clientX, clientY) => fireEvent(target, new MouseEvent("pointerdown", { bubbles: true, clientX, clientY }));
function setBounds(dialog) {
  jest.spyOn(dialog, "getBoundingClientRect").mockReturnValue({ left: 100, top: 100, right: 500, bottom: 350 });
}

test.each([true, false])("resuelve una sola vez al confirmar o cancelar (%s), enfoca Cancelar y devuelve el foco", async confirm => {
  render(<Harness scope="actor-a" expose={expose} />);
  const result = open();
  const dialog = screen.getByRole("dialog", { name: config.title });
  expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  const resolved = jest.fn();
  result.then(resolved);
  userEvent.dblClick(within(dialog).getByRole("button", { name: confirm ? "Dar de baja" : "Cancelar" }));
  await expect(result).resolves.toBe(confirm);
  expect(resolved).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: "Abrir" })).toHaveFocus();
});

test("el evento de Escape cancela sin confirmar y previene el cierre nativo independiente", async () => {
  render(<Harness expose={expose} />);
  const result = open();
  const event = new Event("cancel", { cancelable: true });
  fireEvent(screen.getByRole("dialog"), event);
  expect(event.defaultPrevented).toBe(true);
  await expect(result).resolves.toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("un cierre nativo externo también resuelve como cancelado", async () => {
  render(<Harness expose={expose} />);
  const result = open();
  const dialog = screen.getByRole("dialog");
  act(() => { dialog.close(); fireEvent(dialog, new Event("close")); });
  await expect(result).resolves.toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("el clic exterior cancela, pero los clics interiores y arrastrar hacia fuera no", async () => {
  render(<Harness expose={expose} />);
  const result = open();
  const dialog = screen.getByRole("dialog");
  setBounds(dialog);
  pointerDown(dialog, 102, 102);
  fireEvent.click(dialog, { clientX: 102, clientY: 102 });
  expect(dialog).toBeVisible();
  pointerDown(within(dialog).getByText(config.message), 200, 180);
  fireEvent.click(dialog, { clientX: 20, clientY: 20 });
  expect(dialog).toBeVisible();
  pointerDown(dialog, 20, 20);
  fireEvent.click(dialog, { clientX: 20, clientY: 20 });
  await expect(result).resolves.toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("rechaza una segunda confirmación sin reemplazar la primera", async () => {
  render(<Harness expose={expose} />);
  let first, second;
  act(() => {
    first = ask(config);
    second = ask({ ...config, title: "Otra baja" });
  });
  await expect(second).resolves.toBe(false);
  expect(screen.getByRole("dialog", { name: config.title })).toBeVisible();
  userEvent.click(screen.getByRole("button", { name: "Dar de baja" }));
  await expect(first).resolves.toBe(true);
});

test("cambiar de actor cancela la pendiente y permite una nueva confirmación", async () => {
  const view = render(<Harness scope="actor-a" expose={expose} />);
  const oldAsk = ask;
  const first = open();
  view.rerender(<Harness scope="actor-b" expose={expose} />);
  await expect(first).resolves.toBe(false);
  await expect(oldAsk(config)).resolves.toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
  const second = open();
  userEvent.click(screen.getByRole("button", { name: "Dar de baja" }));
  await expect(second).resolves.toBe(true);
  view.rerender(<Harness scope="actor-a" expose={expose} />);
  await expect(oldAsk(config)).resolves.toBe(false);
  const third = open();
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await expect(third).resolves.toBe(false);
});

test("desmontar cancela la pendiente y no acepta nuevas confirmaciones", async () => {
  const view = render(<Harness expose={expose} />);
  const result = open();
  view.unmount();
  await expect(result).resolves.toBe(false);
  await expect(ask(config)).resolves.toBe(false);
});

test("una segunda confirmación inmediata usa un diálogo nuevo", async () => {
  render(<Harness expose={expose} />);
  const first = open();
  let second;
  await act(async () => {
    first.then(() => { second = ask({ ...config, title: "Segunda baja" }); });
    fireEvent.click(screen.getByRole("button", { name: "Dar de baja" }));
  });
  expect(screen.getByRole("dialog", { name: "Segunda baja" })).toBeVisible();
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await expect(second).resolves.toBe(false);
});

test("funciona dentro de StrictMode", async () => {
  render(<StrictMode><Harness scope="actor-a" expose={expose} /></StrictMode>);
  const result = open();
  userEvent.click(screen.getByRole("button", { name: "Dar de baja" }));
  await expect(result).resolves.toBe(true);
});
