import React from "react";
import axios from "axios";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Layout from "../components/Layout";
import { ActorProvider } from "../hooks/useActor";
import ResetPasswordPage from "./ResetPasswordPage";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const colectivo = {
  id: "colectivo-real",
  nombre: "Comedor de prueba",
  descripcion: "Un colectivo que cocina para su barrio.",
  tipo: { nombre: "comedor" },
  pais: null,
  provincia: null,
  ciudad: null,
};
const usuario = {
  id: "usuario-1",
  email: "comedor@mail.com",
  rol: "COLECTIVO",
  actorId: colectivo.id,
};
const reject = (status, message) =>
  Promise.reject({ response: { status, data: { message } } });

let sesionIniciada;
function backend({ url, data }) {
  if (url === "auth/sesion")
    return sesionIniciada
      ? Promise.resolve({ status: 200, data: usuario })
      : reject(401, "Necesitás iniciar sesión.");
  if (url === "auth/restablecer") {
    if (data.token !== "token-valido")
      return reject(400, "El enlace para restablecer la contraseña venció o ya fue usado. Pedí uno nuevo.");
    sesionIniciada = true;
    return Promise.resolve({ status: 200, data: usuario });
  }
  if (url === `colectivos/${colectivo.id}`)
    return Promise.resolve({ status: 200, data: colectivo });
  return Promise.resolve({ status: 200, data: [] });
}

function CurrentPath() {
  const { pathname, hash } = useLocation();
  return <p>Ruta actual: {pathname + hash}</p>;
}
function Location() {
  const { pathname, hash } = useLocation();
  return <p data-testid="ubicacion">{pathname + hash}</p>;
}
function showApp(entry) {
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  return render(
    <MemoryRouter
      initialEntries={[entry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ActorProvider>
        <Location />
        <Routes>
          <Route element={<Layout />}>
            <Route path="restablecer-contrasena" element={<ResetPasswordPage />} />
            <Route path="*" element={<CurrentPath />} />
          </Route>
        </Routes>
      </ActorProvider>
    </MemoryRouter>,
  );
}
const completar = async (password, confirmacion = password) => {
  userEvent.type(await screen.findByLabelText(/Contraseña nueva/), password);
  userEvent.type(screen.getByLabelText(/Repetí la contraseña/), confirmacion);
  userEvent.click(screen.getByRole("button", { name: "Guardar contraseña" }));
};
const pedidos = (url) =>
  axios.request.mock.calls.filter(([config]) => config.url === url);

beforeEach(() => {
  sesionIniciada = false;
  axios.request.mockReset().mockImplementation(backend);
});
afterEach(() => jest.restoreAllMocks());

test("con un enlace válido guarda la contraseña, inicia sesión y avisa en verde", async () => {
  showApp("/restablecer-contrasena#token=token-valido");
  await completar("clave-nueva-1");

  expect(await screen.findByText("Ruta actual: /mis-proyectos")).toBeInTheDocument();
  expect(pedidos("auth/restablecer")[0][0]).toMatchObject({
    method: "POST",
    data: { token: "token-valido", password: "clave-nueva-1" },
  });
  expect(screen.getByText("Hola, Comedor de prueba.")).toBeInTheDocument();
  expect(
    await screen.findByText("Listo, tu contraseña se actualizó. ¡Hola de nuevo!"),
  ).toBeInTheDocument();
});

test("borra el token de la barra de direcciones al abrir el enlace", async () => {
  showApp("/restablecer-contrasena#token=token-valido");
  await screen.findByLabelText(/Contraseña nueva/);
  await waitFor(() =>
    expect(screen.getByTestId("ubicacion")).toHaveTextContent(/^\/restablecer-contrasena$/),
  );
  // El formulario sigue usando el token que leyó antes de borrarlo.
  await completar("clave-nueva-1");
  expect(await screen.findByText("Ruta actual: /mis-proyectos")).toBeInTheDocument();
  expect(pedidos("auth/restablecer")[0][0].data.token).toBe("token-valido");
});

test("valida que las contraseñas coincidan y el largo mínimo sin llamar al backend", async () => {
  showApp("/restablecer-contrasena#token=token-valido");
  await completar("clave-nueva-1", "otra-clave-2");
  // El error va en un aviso flotante: el formulario no cambia de lugar.
  expect(await screen.findByText("Las contraseñas no coinciden.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
  const confirmacion = screen.getByLabelText(/Repetí la contraseña/);
  expect(confirmacion).toHaveAttribute("aria-invalid", "true");
  expect(confirmacion).toHaveFocus();

  userEvent.clear(screen.getByLabelText(/Contraseña nueva/));
  userEvent.clear(confirmacion);
  await completar("corta");
  expect(await screen.findByText(/entre 8 y 72 caracteres/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Contraseña nueva/)).toHaveAttribute("aria-invalid", "true");
  expect(confirmacion).not.toHaveAttribute("aria-invalid");
  expect(pedidos("auth/restablecer")).toHaveLength(0);
});

test("un enlace vencido muestra el error y ofrece pedir uno nuevo", async () => {
  showApp("/restablecer-contrasena#token=vencido");
  await completar("clave-nueva-1");

  expect(await screen.findByText(/venció o ya fue usado/)).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
  // fireEvent: el pointerdown de Sonner usa setPointerCapture, que jsdom no implementa.
  fireEvent.click(screen.getByRole("button", { name: "Pedir un enlace nuevo" }));
  expect(await screen.findByText("Ruta actual: /espacio")).toBeInTheDocument();
});

test("sin token avisa que el enlace no es válido", async () => {
  showApp("/restablecer-contrasena");
  expect(await screen.findByRole("alert")).toHaveTextContent("Este enlace no es válido");
  expect(screen.queryByLabelText(/Contraseña nueva/)).toBeNull();
});
