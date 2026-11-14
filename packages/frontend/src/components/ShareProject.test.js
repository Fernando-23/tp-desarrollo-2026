import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShareProject, { mensajeProyecto, MAX_MENSAJE_LINKEDIN } from "./ShareProject";
import { useActor } from "../hooks/useActor";
import { linkedinService } from "../services/linkedin";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("../services/linkedin", () => ({
  linkedinService: { estado: jest.fn(), publicarProyecto: jest.fn() },
}));

const proyecto = { colectivoId: "ong", id: "014e8f92-5288-40af-a02b-14f352e02df6", titulo: "Mapa solidario", descripcion: "Una app para colaborar" };
function mostrar(tipo = "colectivo", abrir = true) {
  useActor.mockReturnValue({ actor: tipo ? { tipo, id: tipo === "colectivo" ? "ong" : "persona-demo" } : null });
  const vista = render(<MemoryRouter><ShareProject project={proyecto} /></MemoryRouter>);
  const boton = screen.queryByRole("button", { name: "Compartir proyecto" });
  if (abrir && boton) fireEvent.click(boton);
  return vista;
}

beforeEach(() => {
  jest.clearAllMocks();
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: true });
  linkedinService.publicarProyecto.mockResolvedValue({ publicado: true, publicacionId: "urn:li:share:123" });
});

test("el editor se abre a pedido sin consultar LinkedIn y conserva el borrador al cerrarlo", () => {
  mostrar("colectivo", false);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Compartir proyecto" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Mi borrador" } });
  fireEvent.click(screen.getByRole("button", { name: "Cerrar publicación" }));
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Compartir proyecto" }));
  expect(screen.getByRole("textbox")).toHaveValue("Mi borrador");
  expect(linkedinService.estado).not.toHaveBeenCalled();
});

test("no muestra la acción de difundir a una colaboradora", () => {
  mostrar("colaboradora");
  expect(screen.queryByRole("button", { name: "Compartir proyecto" })).not.toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("muestra un editor precargado con el enlace directo al proyecto", () => {
  mostrar();
  expect(screen.getByRole("heading", { name: "Publicar en LinkedIn" })).toBeInTheDocument();
  const editor = screen.getByRole("textbox", { name: "Mensaje de la publicación" });
  expect(editor.value).toContain("Mapa solidario");
  expect(editor.value).toContain("Una app para colaborar");
  const enlaceEsperado = `${window.location.origin}/proyectos/${proyecto.id}`;
  expect(editor.value).toContain(enlaceEsperado);
  expect(screen.getByRole("link", { name: "Ver proyecto" })).toHaveAttribute("href", enlaceEsperado);
  expect(screen.queryByText(/Si el enlace es localhost|Este es el mensaje predefinido/)).not.toBeInTheDocument();
  expect(screen.queryByText("Difundí este proyecto")).not.toBeInTheDocument();
});

test("no permite publicar a visitantes ni a colectivos ajenos", () => {
  const { rerender } = mostrar(null);
  expect(screen.queryByRole("button", { name: "Publicar en LinkedIn" })).not.toBeInTheDocument();
  useActor.mockReturnValue({ actor: { tipo: "colectivo", id: "otro-colectivo" } });
  rerender(<MemoryRouter><ShareProject project={proyecto} /></MemoryRouter>);
  expect(screen.queryByRole("button", { name: "Publicar en LinkedIn" })).not.toBeInTheDocument();
});

test("el colectivo dueño puede editar y publicar el mensaje", async () => {
  mostrar("colectivo");
  const editor = screen.getByRole("textbox", { name: "Mensaje de la publicación" });
  fireEvent.change(editor, { target: { value: "Mi mensaje personalizado para LinkedIn" } });
  fireEvent.click(screen.getByRole("button", { name: "Publicar en LinkedIn" }));
  await waitFor(() => expect(linkedinService.publicarProyecto).toHaveBeenCalledWith(proyecto.id, "Mi mensaje personalizado para LinkedIn"));
  expect(await screen.findByText("¡Proyecto publicado en LinkedIn!")).toBeInTheDocument();
});

test("permite restaurar el texto sugerido", () => {
  mostrar();
  const editor = screen.getByRole("textbox", { name: "Mensaje de la publicación" });
  const original = editor.value;
  fireEvent.change(editor, { target: { value: "Otro texto" } });
  fireEvent.click(screen.getByRole("button", { name: "Restablecer mensaje" }));
  expect(editor.value).toBe(original);
});

test("bloquea el envío vacío y limita la longitud", () => {
  mostrar();
  const editor = screen.getByRole("textbox", { name: "Mensaje de la publicación" });
  expect(editor).toHaveAttribute("maxlength", String(MAX_MENSAJE_LINKEDIN));
  fireEvent.change(editor, { target: { value: "   " } });
  expect(screen.getByRole("button", { name: "Publicar en LinkedIn" })).toBeDisabled();
  expect(linkedinService.publicarProyecto).not.toHaveBeenCalled();
});

test("cambiar de proyecto descarta el editor y el borrador anteriores", () => {
  const vista = mostrar();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Borrador anterior" } });
  vista.rerender(<MemoryRouter><ShareProject project={{ ...proyecto, id: "otro", titulo: "Otro proyecto" }} /></MemoryRouter>);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Compartir proyecto" }));
  expect(screen.getByRole("textbox").value).toContain("Otro proyecto");
  expect(screen.getByRole("textbox").value).not.toContain("Borrador anterior");
});

test("no publica si cambia el actor durante la comprobación de conexión", async () => {
  let resolver;
  linkedinService.estado.mockImplementation(() => new Promise(resolve => { resolver = resolve; }));
  const vista = mostrar();
  fireEvent.click(screen.getByRole("button", { name: "Publicar en LinkedIn" }));
  useActor.mockReturnValue({ actor: { tipo: "colaboradora", id: "otra-persona" } });
  vista.rerender(<MemoryRouter><ShareProject project={proyecto} /></MemoryRouter>);
  await act(async () => { resolver({ configurado: true, conectado: true }); });
  expect(linkedinService.publicarProyecto).not.toHaveBeenCalled();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("pide conectar LinkedIn si todavía no hay autorización", async () => {
  linkedinService.estado.mockResolvedValue({ configurado: true, conectado: false });
  mostrar();
  fireEvent.click(screen.getByRole("button", { name: "Publicar en LinkedIn" }));
  expect(await screen.findByRole("link", { name: /conectá tu cuenta de LinkedIn/i })).toHaveAttribute("href", "/linkedin");
  expect(linkedinService.publicarProyecto).not.toHaveBeenCalled();
});

test("muestra un error de conexión y no intenta publicar", async () => {
  linkedinService.estado.mockRejectedValue(new Error("sin red"));
  mostrar();
  fireEvent.click(screen.getByRole("button", { name: "Publicar en LinkedIn" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos comprobar");
  expect(linkedinService.publicarProyecto).not.toHaveBeenCalled();
});

test("incluye enlaces HTTPS públicos y permite localhost solo para probar en desarrollo", () => {
  const mensaje = mensajeProyecto(proyecto, "https://codigoavoluntad.example");
  expect(mensaje).toContain(`https://codigoavoluntad.example/proyectos/${proyecto.id}`);
  expect(mensajeProyecto(proyecto, "http://localhost:3001"))
    .toContain(`http://localhost:3001/proyectos/${proyecto.id}`);
  expect(mensajeProyecto(proyecto, "javascript:alert(1)")).not.toContain("javascript:");
});

test("publica el enlace directo que se ve en el editor", async () => {
  mostrar();
  const editor = screen.getByRole("textbox", { name: "Mensaje de la publicación" });
  const textoConfirmado = editor.value;
  expect(textoConfirmado).toContain(`/proyectos/${proyecto.id}`);
  fireEvent.click(screen.getByRole("button", { name: "Publicar en LinkedIn" }));
  await waitFor(() => expect(linkedinService.publicarProyecto).toHaveBeenCalledWith(proyecto.id, textoConfirmado));
});
