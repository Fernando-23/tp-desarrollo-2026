import React, { useRef, useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MobileNavigation from "./MobileNavigation";

function Harness() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const contentRef = useRef(null);
  return <>
    <button ref={triggerRef} onClick={() => setOpen(true)}>Abrir menú</button>
    <main ref={contentRef} tabIndex={-1}>Contenido</main>
    {open && <MobileNavigation triggerRef={triggerRef} contentRef={contentRef} onClose={() => setOpen(false)}>
      <a href="#contenido">Ir al contenido</a>
      <p>Interior del menú</p>
    </MobileNavigation>}
  </>;
}

let showModalDescriptor, closeDescriptor, overflow;
beforeEach(() => {
  overflow = document.body.style.overflow;
  showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value() { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value() { this.removeAttribute("open"); } });
});
afterEach(() => {
  cleanup();
  document.body.style.overflow = overflow;
  if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModalDescriptor);
  else delete HTMLDialogElement.prototype.showModal;
  if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "close", closeDescriptor);
  else delete HTMLDialogElement.prototype.close;
});

test.each(["botón", "Escape"])("cerrar con %s devuelve el foco y restaura el overflow anterior", method => {
  document.body.style.overflow = "scroll";
  render(<Harness />);
  const trigger = screen.getByRole("button", { name: "Abrir menú" });
  userEvent.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Menú de navegación" });
  expect(dialog).toHaveAttribute("open");
  expect(document.body.style.overflow).toBe("hidden");
  expect(within(dialog).getByRole("button", { name: "Cerrar menú" })).toHaveFocus();
  if (method === "Escape") fireEvent(dialog, new Event("cancel", { cancelable: true }));
  else userEvent.click(within(dialog).getByRole("button", { name: "Cerrar menú" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.body.style.overflow).toBe("scroll");
  expect(trigger).toHaveFocus();
});

test("solo un clic que empieza y termina en el fondo cierra el menú", () => {
  render(<Harness />);
  userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
  const dialog = screen.getByRole("dialog");
  dialog.getBoundingClientRect = () => ({ left: 0, top: 0, right: 280, bottom: 640 });
  const pointerDown = (target, x, y) => {
    const event = new MouseEvent("pointerdown", { bubbles: true, clientX: x, clientY: y });
    fireEvent(target, event);
  };
  pointerDown(dialog, 100, 100);
  fireEvent.click(dialog, { clientX: 100, clientY: 100 });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  pointerDown(screen.getByText("Interior del menú"), 100, 100);
  fireEvent.click(dialog, { clientX: 350, clientY: 100 });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  pointerDown(dialog, 350, 100);
  fireEvent.click(dialog, { clientX: 350, clientY: 100 });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("desmontar con el menú abierto libera el scroll", () => {
  const view = render(<Harness />);
  userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
  expect(document.body.style.overflow).toBe("hidden");
  view.unmount();
  expect(document.body.style.overflow).toBe(overflow);
});
