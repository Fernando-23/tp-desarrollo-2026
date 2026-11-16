import React from "react";
import axios from "axios";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { useActor } from "../hooks/useActor";
import {
  proyectosService as proyectosMock,
  habilidadesService as habilidadesMock,
} from "../services/api";
import ProjectCreatePage from "./ProjectCreatePage";
import ProjectDetailPage from "./ProjectDetailPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));
jest.setTimeout(30000);
const skills = [
  { codigo: "react", titulo: "React", descripcion: "Interfaces" },
  { codigo: "node.js", titulo: "Node.js", descripcion: "Servicios" },
  {
    codigo: "accesibilidad",
    titulo: "Accesibilidad",
    descripcion: "Acceso universal",
  },
];
const fecha = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
const response = (data, status = 200) => ({ data, status });
let saved;
function selectActor(
  actor = {
    id: "colectivo-real",
    tipo: "colectivo",
    nombre: "Colectivo activo",
  },
) {
  useActor.mockReturnValue({
    actor,
    canManageProject: (p) =>
      actor?.tipo === "colectivo" && p?.colectivoId === actor.id,
  });
}
const defaultRequest = ({ url, method, data }) => {
  if (url === "habilidades") return Promise.resolve(response(skills));
  if (url === "proyectos" && method === "POST") {
    saved = {
      id: "nuevo-real",
      colectivo: "Colectivo activo",
      estado: "PUBLICADO",
      fechaAlta: new Date().toISOString(),
      fechaCierre: null,
      ...data,
      perfiles: data.perfiles.map((p, index) => ({
        ...p,
        id: `perfil-real-${index}`,
        cuposDisponibles: p.limiteColaboraciones ?? null,
        postulacionesAceptadas: [],
      })),
    };
    return Promise.resolve(response(saved, 201));
  }
  if (url === "proyectos/nuevo-real")
    return Promise.resolve(
      response({ ...saved, hitos: [], porcentajeAvance: null, versionHitos: 0 }),
    );
  throw new Error(`Solicitud inesperada: ${method || "GET"} ${url}`);
};
function showPage() {
  return render(
    <MemoryRouter
      initialEntries={["/proyectos/nuevo"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Link to="/otra">Otra vista</Link>
      <Toaster />
      <Routes>
        <Route path="/proyectos/nuevo" element={<ProjectCreatePage />} />
        <Route path="/proyectos/:id" element={<ProjectDetailPage />} />
        <Route path="/proyectos" element={<h1>Catálogo de proyectos</h1>} />
        <Route path="/otra" element={<h1>Otra pantalla</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}
// Los errores del formulario salen en un aviso flotante (Sonner), no en un recuadro fijo.
async function expectToast(texto) {
  await waitFor(() =>
    expect(
      [...document.querySelectorAll("[data-sonner-toast]")].some((aviso) =>
        aviso.textContent.includes(texto),
      ),
    ).toBe(true),
  );
}
async function fillProject() {
  userEvent.type(screen.getByLabelText(/^Título/), "Proyecto de prueba");
  userEvent.type(
    screen.getByLabelText(/^Descripción/),
    "Descripción del proyecto de prueba",
  );
  fireEvent.change(screen.getByLabelText(/Fecha límite del proyecto/), {
    target: { value: fecha },
  });
  await waitFor(() => expect(axios.request).toHaveBeenCalled());
}
async function addProfile(index = 1) {
  userEvent.click(screen.getByRole("button", { name: /Agregar perfil/ }));
  const group = await screen.findByRole("group", { name: `Perfil ${index}` });
  fireEvent.change(within(group).getByLabelText(/Nombre del rol/), {
    target: { value: `Desarrollo ${index}` },
  });
  fireEvent.change(within(group).getByLabelText(/Descripción del rol/), {
    target: { value: "Desarrollo de interfaces accesibles" },
  });
  const required = within(group).getByRole("group", {
    name: /Habilidades requeridas/,
  });
  userEvent.click(within(required).getByText("Seleccionar habilidades"));
  userEvent.click(within(required).getByRole("checkbox", { name: "React" }));
  return group;
}
const posts = () =>
  axios.request.mock.calls.filter(([config]) => config.method === "POST");
beforeEach(() => {
  saved = null;
  selectActor();
  axios.request.mockReset().mockImplementation(defaultRequest);
});
afterEach(() => jest.restoreAllMocks());

test("crea sin enlaces ni perfiles, con el colectivo activo y navega al detalle real", async () => {
  const mock = jest.spyOn(proyectosMock, "crear");
  const skillsMock = jest.spyOn(habilidadesMock, "listar");
  showPage();
  await fillProject();
  expect(screen.getByLabelText("Repositorio de código")).not.toBeRequired();
  expect(screen.getByLabelText("Sistema en producción")).not.toBeRequired();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Proyecto de prueba",
    }),
  ).toBeInTheDocument();
  expect(posts()).toHaveLength(1);
  expect(posts()[0][0].data).toEqual({
    titulo: "Proyecto de prueba",
    descripcion: "Descripción del proyecto de prueba",
    colectivoId: "colectivo-real",
    fechaLimite: new Date(`${fecha}T23:59:59`).toISOString(),
    enlaceCodigoFuente: null,
    enlaceSistemaEnFuncionamiento: null,
    busquedaAbierta: true,
    busquedaAbiertaHasta: null,
    perfiles: [],
  });
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "proyectos/nuevo-real",
      signal: expect.any(AbortSignal),
    }),
  );
  expect(screen.getByText("Repositorio no disponible")).toHaveClass(
    "external-link",
    "is-unavailable",
  );
  expect(
    screen.getByText("Sistema en producción no disponible"),
  ).toHaveClass("is-unavailable");
  expect(screen.queryByRole("link", { name: /Repositorio de código/ })).toBeNull();
  expect(mock).not.toHaveBeenCalled();
  expect(skillsMock).not.toHaveBeenCalled();
});

test("envía un enlace opcional y mantiene el otro ausente", async () => {
  showPage();
  await fillProject();
  userEvent.type(
    screen.getByLabelText("Repositorio de código"),
    "https://example.com/codigo",
  );
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await screen.findByRole("heading", { level: 1, name: "Proyecto de prueba" });
  expect(posts()[0][0].data).toMatchObject({
    enlaceCodigoFuente: "https://example.com/codigo",
    enlaceSistemaEnFuncionamiento: null,
  });
});

test("envía ambos enlaces, búsqueda deshabilitada y fecha local convertida a ISO", async () => {
  showPage();
  await fillProject();
  userEvent.type(
    screen.getByLabelText("Repositorio de código"),
    "https://example.com/codigo",
  );
  userEvent.type(
    screen.getByLabelText("Sistema en producción"),
    "https://example.com/sistema",
  );
  userEvent.click(
    screen.getByRole("checkbox", {
      name: "Abrir la búsqueda de colaboraciones",
    }),
  );
  fireEvent.change(
    screen.getByLabelText("Recibir postulaciones hasta (opcional)"),
    { target: { value: "2030-05-20T16:30" } },
  );
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await screen.findByRole("heading", { level: 1, name: "Proyecto de prueba" });
  expect(posts()[0][0].data).toMatchObject({
    enlaceCodigoFuente: "https://example.com/codigo",
    enlaceSistemaEnFuncionamiento: "https://example.com/sistema",
    busquedaAbierta: false,
    busquedaAbiertaHasta: new Date("2030-05-20T16:30").toISOString(),
  });
});

test("carga habilidades reales una vez para varios perfiles y envía códigos, números y cupos", async () => {
  showPage();
  await fillProject();
  const first = await addProfile();
  fireEvent.change(within(first).getByLabelText(/Horas de dedicación/), {
    target: { value: "8" },
  });
  userEvent.selectOptions(
    within(first).getByLabelText("Frecuencia"),
    "HORAS_MENSUALES",
  );
  fireEvent.change(within(first).getByLabelText("Cupo (opcional)"), {
    target: { value: "2" },
  });
  userEvent.click(
    within(first).getByRole("checkbox", { name: "Con incentivo económico" }),
  );
  userEvent.click(
    within(first).getByRole("checkbox", {
      name: "Agregar habilidades opcionales",
    }),
  );
  const optional = within(first).getByRole("group", { name: "Habilidades opcionales" });
  userEvent.click(within(optional).getByText("Seleccionar habilidades"));
  userEvent.click(within(optional).getByRole("checkbox", { name: "Node.js" }));
  await addProfile(2);
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await screen.findByRole("heading", { level: 1, name: "Proyecto de prueba" });
  expect(
    axios.request.mock.calls.filter(([config]) => config.url === "habilidades"),
  ).toHaveLength(1);
  expect(posts()[0][0].data.perfiles).toEqual([
    {
      nombre: "Desarrollo 1",
      busquedaAbierta: true,
      descripcion: "Desarrollo de interfaces accesibles",
      cantidadHoras: 8,
      unidadCompromiso: "HORAS_MENSUALES",
      limiteColaboraciones: 2,
      modalidadesColaboracion: ["GRATUITA", "CON_INCENTIVO_ECONOMICO"],
      habilidadesRequeridas: ["react"],
      habilidadesOpcionales: ["node.js"],
    },
    {
      nombre: "Desarrollo 2",
      busquedaAbierta: true,
      descripcion: "Desarrollo de interfaces accesibles",
      cantidadHoras: 4,
      unidadCompromiso: "HORAS_SEMANALES",
      limiteColaboraciones: null,
      modalidadesColaboracion: ["GRATUITA"],
      habilidadesRequeridas: ["react"],
      habilidadesOpcionales: [],
    },
  ]);
});

test("quitar un perfil conserva los datos y la sección opcional del perfil restante", async () => {
  showPage();
  await fillProject();
  await addProfile();
  const second = await addProfile(2);
  userEvent.click(
    within(second).getByRole("checkbox", {
      name: "Agregar habilidades opcionales",
    }),
  );
  const optional = within(second).getByRole("group", { name: "Habilidades opcionales" });
  userEvent.click(within(optional).getByText("Seleccionar habilidades"));
  userEvent.click(within(optional).getByRole("checkbox", { name: "Accesibilidad" }));
  userEvent.click(screen.getByRole("button", { name: "Quitar perfil 1" }));
  const remaining = screen.getByRole("group", { name: "Perfil 1" });
  expect(within(remaining).getByLabelText(/Nombre del rol/)).toHaveValue(
    "Desarrollo 2",
  );
  expect(
    within(remaining).getByRole("group", { name: "Habilidades opcionales" }),
  ).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await screen.findByRole("heading", { level: 1, name: "Proyecto de prueba" });
  expect(posts()[0][0].data.perfiles[0].habilidadesOpcionales).toEqual([
    "accesibilidad",
  ]);
});

test("no publica un perfil sin habilidades requeridas ni modalidades", async () => {
  showPage();
  await fillProject();
  const group = await addProfile();
  userEvent.click(within(group).getByRole("checkbox", { name: "Voluntaria" }));
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("Cada perfil necesita al menos una habilidad requerida y una modalidad.");
  expect(posts()).toHaveLength(0);
});

test("un fallo del catálogo muestra reintento y no recupera habilidades mock", async () => {
  axios.request.mockImplementation((config) =>
    config.url === "habilidades"
      ? Promise.resolve(response({ message: "Catálogo no disponible" }, 503))
      : defaultRequest(config),
  );
  const mock = jest.spyOn(habilidadesMock, "listar");
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Agregar perfil/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Catálogo no disponible",
  );
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  expect(posts()).toHaveLength(0);
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByRole("checkbox", { name: "Node.js" }),
  ).toBeInTheDocument();
  expect(mock).not.toHaveBeenCalled();
});

test("el catálogo vacío se informa y no permite publicar perfiles incompletos", async () => {
  axios.request.mockImplementation((config) =>
    config.url === "habilidades"
      ? Promise.resolve(response([]))
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Agregar perfil/ }));
  expect(
    await screen.findByText("No hay habilidades disponibles en el catálogo."),
  ).toBeInTheDocument();
  expect(posts()).toHaveLength(0);
});

test("sin perfiles se puede publicar aunque no esté disponible el catálogo", async () => {
  axios.request.mockImplementation((config) =>
    config.url === "habilidades"
      ? Promise.resolve(response({ message: "Catálogo no disponible" }, 503))
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Proyecto de prueba",
    }),
  ).toBeInTheDocument();
  expect(posts()[0][0].data.perfiles).toEqual([]);
});

test("un error de validación conserva el borrador y presenta los errores del perfil", async () => {
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? Promise.resolve(
          response(
            {
              message: "Datos inválidos",
              errores: [
                {
                  campo: "perfiles.0.nombre",
                  mensaje: "Revisá el nombre del rol",
                },
              ],
            },
            400,
          ),
        )
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  await addProfile();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("Perfil 1 · Nombre del rol: Revisá el nombre del rol");
  expect(screen.getByLabelText(/^Título/)).toHaveValue("Proyecto de prueba");
  expect(screen.getByLabelText(/Nombre del rol/)).toHaveValue("Desarrollo 1");
});

test("un colectivo inexistente informa el 404 sin cambiar la identidad ni usar el mock", async () => {
  selectActor({
    id: "colectivo-inexistente",
    tipo: "colectivo",
    nombre: "Prueba",
  });
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? Promise.resolve(response({ message: "Colectivo no encontrado" }, 404))
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("Colectivo no encontrado");
  expect(posts()[0][0].data.colectivoId).toBe("colectivo-inexistente");
});

test("bloquea doble envío, edición de campos y cancelar mientras publica", async () => {
  let finish;
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await waitFor(() => expect(posts()).toHaveLength(1));
  expect(screen.getByLabelText(/^Título/)).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  fireEvent.submit(screen.getByRole("form", { name: "Crear proyecto" }));
  expect(posts()).toHaveLength(1);
  await act(async () =>
    finish(response({ message: "Servidor no disponible" }, 503)),
  );
  expect(screen.getByLabelText(/^Título/)).not.toBeDisabled();
});

test("una respuesta tardía no redirige después de navegar a otra pantalla", async () => {
  let finish;
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await waitFor(() => expect(posts()).toHaveLength(1));
  userEvent.click(screen.getByRole("link", { name: "Otra vista" }));
  await screen.findByRole("heading", { name: "Otra pantalla" });
  await act(async () =>
    finish(
      response(
        { id: "nuevo-real", colectivoId: "colectivo-real", perfiles: [] },
        201,
      ),
    ),
  );
  expect(
    screen.getByRole("heading", { name: "Otra pantalla" }),
  ).toBeInTheDocument();
  expect(
    axios.request.mock.calls.some(
      ([config]) => config.url === "proyectos/nuevo-real",
    ),
  ).toBe(false);
});

test("una respuesta de creación incompleta no se trata como éxito", async () => {
  axios.request.mockImplementation((config) =>
    config.method === "POST"
      ? Promise.resolve(response({}, 201))
      : defaultRequest(config),
  );
  showPage();
  await fillProject();
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("Consultá Mis proyectos antes de volver a publicar");
  expect(
    screen.getByRole("form", { name: "Crear proyecto" }),
  ).toBeInTheDocument();
});

test("una fecha límite pasada se informa sin enviar la solicitud", async () => {
  showPage();
  await fillProject();
  fireEvent.change(screen.getByLabelText(/Fecha límite del proyecto/), {
    target: { value: "2020-01-01" },
  });
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("fecha límite válida y futura");
  expect(posts()).toHaveLength(0);
});

test("un vencimiento de búsqueda pasado se informa sin enviar la solicitud", async () => {
  showPage();
  await fillProject();
  fireEvent.change(
    screen.getByLabelText("Recibir postulaciones hasta (opcional)"),
    { target: { value: "2020-01-01T10:00" } },
  );
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("fecha válida y futura para el vencimiento de la búsqueda");
  expect(posts()).toHaveLength(0);
});

test("un enlace informado debe ser HTTP(S)", async () => {
  showPage();
  await fillProject();
  userEvent.type(
    screen.getByLabelText("Repositorio de código"),
    "ftp://example.com/codigo",
  );
  userEvent.click(screen.getByRole("button", { name: /Publicar proyecto/ }));
  await expectToast("URL HTTP(S) válida");
  expect(posts()).toHaveLength(0);
});

test("cancelar no crea un proyecto y aborta la consulta del catálogo", async () => {
  showPage();
  await fillProject();
  const signal = axios.request.mock.calls.find(
    ([config]) => config.url === "habilidades",
  )[0].signal;
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(
    await screen.findByRole("heading", { name: "Catálogo de proyectos" }),
  ).toBeInTheDocument();
  expect(signal.aborted).toBe(true);
  expect(posts()).toHaveLength(0);
});

test.each([null, { id: "persona", tipo: "colaboradora" }])(
  "el actor %p no puede publicar un proyecto",
  async (actor) => {
    selectActor(actor);
    showPage();
    expect(screen.getByText("Ingresá con tu colectivo")).toBeInTheDocument();
    await act(async () => {});
    expect(axios.request).not.toHaveBeenCalled();
  },
);
