import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProjectMilestones from "./ProjectMilestones";
import { proyectosService } from "../services/proyectos";

jest.mock("../services/proyectos", () => ({
  proyectosService: { guardarHitos: jest.fn() },
}));
const project = () => ({
  id: "proyecto",
  versionHitos: 2,
  porcentajeAvance: 50,
  hitos: [
    {
      id: "a",
      descripcion: "Primer avance",
      porcentajeConcrecion: 20,
      fecha: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "b",
      descripcion: "Segundo avance",
      porcentajeConcrecion: 50,
      fecha: "2026-02-01T00:00:00.000Z",
    },
  ],
});
let showModal, close;
beforeEach(() => {
  proyectosService.guardarHitos.mockReset().mockResolvedValue({});
  showModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  close = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
});
afterEach(() => {
  if (showModal)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModal);
  else delete HTMLDialogElement.prototype.showModal;
  if (close) Object.defineProperty(HTMLDialogElement.prototype, "close", close);
  else delete HTMLDialogElement.prototype.close;
});
const show = (overrides = {}) => {
  const props = {
    project: project(),
    canManage: true,
    scope: "colectivo",
    onSaved: jest.fn(),
    onReload: jest.fn(),
    ...overrides,
  };
  return { ...render(<ProjectMilestones {...props} />), props };
};
const rows = () => screen.getAllByRole("group", { name: /^Hito \d+$/ });
const porcentaje = (row) =>
  within(row).getByRole("textbox", { name: "Porcentaje de concreción (%)" });

test("arrastra libremente, conserva un borrador inválido y guarda orden y porcentajes juntos", async () => {
  const { props } = show();
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  const transfer = { setData: jest.fn() };
  fireEvent.dragStart(
    screen.getByRole("button", { name: "Arrastrar hito 2" }),
    { dataTransfer: transfer },
  );
  fireEvent.dragOver(rows()[0]);
  fireEvent.drop(rows()[0]);
  expect(
    within(rows()[0]).getByRole("textbox", { name: "Descripción del hito" }),
  ).toHaveValue("Segundo avance");
  expect(porcentaje(rows()[0])).toHaveValue("50");
  expect(screen.getByText("50% completado")).toBeInTheDocument();
  expect(proyectosService.guardarHitos).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "El porcentaje del hito 2 debe ser mayor que el del hito 1 (50 %)",
  );
  expect(proyectosService.guardarHitos).not.toHaveBeenCalled();
  fireEvent.change(porcentaje(rows()[0]), { target: { value: "10" } });
  fireEvent.change(porcentaje(rows()[1]), { target: { value: "70" } });
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledTimes(1));
  expect(proyectosService.guardarHitos).toHaveBeenCalledWith("proyecto", {
    versionHitos: 2,
    hitos: [
      { id: "b", descripcion: "Segundo avance", porcentajeConcrecion: 10 },
      { id: "a", descripcion: "Primer avance", porcentajeConcrecion: 70 },
    ],
  });
});

test("las flechas modifican el borrador y Cancelar restaura la versión guardada sin escribir", () => {
  show();
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  userEvent.click(screen.getByRole("button", { name: "Subir hito 2" }));
  expect(porcentaje(rows()[0])).toHaveValue("50");
  fireEvent.change(porcentaje(rows()[0]), { target: { value: "99" } });
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("form", { name: "Editar hitos" })).toBeNull();
  expect(screen.getByText("50% completado")).toBeInTheDocument();
  expect(proyectosService.guardarHitos).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  expect(porcentaje(rows()[0])).toHaveValue("20");
});

test.each(["20.5", "20,5", "0", "101", "1.0", "1e2"])(
  "explica porcentaje inválido %s sin enviar ni perder datos",
  (valor) => {
    show({
      project: {
        id: "proyecto",
        versionHitos: 0,
        porcentajeAvance: null,
        hitos: [],
      },
    });
    userEvent.click(screen.getByRole("button", { name: "Agregar hito" }));
    userEvent.type(
      within(rows()[0]).getByRole("textbox", { name: "Descripción del hito" }),
      "Primer avance",
    );
    fireEvent.change(porcentaje(rows()[0]), { target: { value: valor } });
    userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ingresá un número entero entre 1 y 100, sin decimales",
    );
    expect(porcentaje(rows()[0])).toHaveValue(valor);
    expect(proyectosService.guardarHitos).not.toHaveBeenCalled();
  },
);

test("agrega hitos en el borrador y omite IDs y fechas de servidor para los nuevos", async () => {
  const { props } = show({
    project: {
      id: "proyecto",
      versionHitos: 0,
      porcentajeAvance: null,
      hitos: [],
    },
  });
  userEvent.click(screen.getByRole("button", { name: "Agregar hito" }));
  userEvent.type(
    within(rows()[0]).getByRole("textbox", { name: "Descripción del hito" }),
    "  Diseño completo  ",
  );
  fireEvent.change(porcentaje(rows()[0]), { target: { value: "1" } });
  userEvent.click(screen.getByRole("button", { name: "Agregar otro hito" }));
  userEvent.type(
    within(rows()[1]).getByRole("textbox", { name: "Descripción del hito" }),
    "Entrega final",
  );
  fireEvent.change(porcentaje(rows()[1]), { target: { value: "100" } });
  expect(proyectosService.guardarHitos).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledTimes(1));
  expect(proyectosService.guardarHitos).toHaveBeenCalledWith("proyecto", {
    versionHitos: 0,
    hitos: [
      { descripcion: "Diseño completo", porcentajeConcrecion: 1 },
      { descripcion: "Entrega final", porcentajeConcrecion: 100 },
    ],
  });
});

test("eliminar solicita confirmación, solo cambia el borrador y admite guardar una lista vacía", async () => {
  const { props } = show();
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  userEvent.click(within(rows()[0]).getByRole("button", { name: "Eliminar" }));
  let dialog = await screen.findByRole("dialog", { name: "Quitar hito" });
  userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(rows()).toHaveLength(2);
  for (let i = 0; i < 2; i++) {
    userEvent.click(
      within(rows()[0]).getByRole("button", { name: "Eliminar" }),
    );
    dialog = await screen.findByRole("dialog", { name: "Quitar hito" });
    userEvent.click(
      within(dialog).getByRole("button", { name: "Quitar hito" }),
    );
    await waitFor(() =>
      expect(
        screen.queryAllByRole("group", { name: /^Hito \d+$/ }),
      ).toHaveLength(1 - i),
    );
  }
  expect(screen.getByText("50% completado")).toBeInTheDocument();
  expect(proyectosService.guardarHitos).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledTimes(1));
  expect(proyectosService.guardarHitos).toHaveBeenCalledWith("proyecto", {
    versionHitos: 2,
    hitos: [],
  });
});

test("un conflicto conserva el borrador y requiere confirmación para recargar", async () => {
  proyectosService.guardarHitos.mockRejectedValueOnce(
    Object.assign(new Error("Los hitos cambiaron mientras editabas"), {
      status: 409,
    }),
  );
  const { props } = show();
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  fireEvent.change(porcentaje(rows()[1]), { target: { value: "80" } });
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Los hitos cambiaron mientras editabas",
  );
  expect(porcentaje(rows()[1])).toHaveValue("80");
  expect(props.onSaved).not.toHaveBeenCalled();
  userEvent.click(screen.getByRole("button", { name: "Recargar historial" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Recargar historial",
  });
  expect(props.onReload).not.toHaveBeenCalled();
  userEvent.click(
    within(dialog).getByRole("button", { name: "Recargar historial" }),
  );
  await waitFor(() => expect(props.onReload).toHaveBeenCalledTimes(1));
});

test("bloquea doble envío y descarta callbacks al desmontar durante el guardado", async () => {
  let completar;
  proyectosService.guardarHitos.mockReturnValue(
    new Promise((resolve) => {
      completar = resolve;
    }),
  );
  const view = show();
  userEvent.click(screen.getByRole("button", { name: "Editar hitos" }));
  const form = screen.getByRole("form", { name: "Editar hitos" });
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(proyectosService.guardarHitos).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
  view.unmount();
  await act(async () => completar({}));
  expect(view.props.onSaved).not.toHaveBeenCalled();
});

test("las personas sin permiso solo ven el avance y el historial", () => {
  show({ canManage: false });
  expect(screen.getByText("50% completado")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Editar hitos" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Agregar hito" })).toBeNull();
});
