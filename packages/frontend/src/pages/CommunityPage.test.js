import React from "react";
import axios from "axios";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import {
  colaboradoresService as personasMock,
  mensajesService,
} from "../services/api";
import { colaboradoresService } from "../services/colaboradores";
import { proyectosService } from "../services/proyectos";
import CommunityPage from "./CommunityPage";
import PersonDetailPage from "./PersonDetailPage";

jest.mock("../hooks/useActor", () => ({ useActor: jest.fn() }));
jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

const project = {
  id: "proyecto-propio",
  colectivoId: "colectivo-propio",
  titulo: "Proyecto propio",
  estado: "PUBLICADO",
  busquedaAbierta: true,
  perfiles: [{ id: "perfil-react", nombre: "Desarrollo React" }],
};
const person = {
  id: "persona-react",
  nombreFantasia: "Persona React",
  nombre: "Ada",
  apellido: "Lovelace",
  presentacion: "Construyo interfaces",
  pronombres: ["ella"],
  habilidades: [{ codigo: "react", titulo: "React" }],
  aceptaMensajeriaInterna: true,
};
const otherPerson = {
  ...person,
  id: "persona-python",
  nombreFantasia: null,
  nombre: "Ana",
  apellido: "Python",
  presentacion: "Automatizo tareas",
  habilidades: [{ codigo: "python", titulo: "Python" }],
  aceptaMensajeriaInterna: false,
};
const accepted = {
  id: "aceptada",
  estado: "ACEPTADA",
  personaId: person.id,
  esAnonima: true,
  personaColaboradora: {
    id: person.id,
    mediosDeContacto: [
      { id: "email", tipo: "EMAIL", valor: "privado@example.com" },
    ],
  },
};
const response = (data, status = 200) => ({ status, data });
const compatiblePath = `proyectos/${project.id}/perfiles/perfil-react/colaboradores-compatibles`;
function actor(value = null) {
  useActor.mockReturnValue({
    actor: value,
    isOrganization: value?.tipo === "colectivo",
    canManageProject: (p) =>
      value?.tipo === "colectivo" && p?.colectivoId === value.id,
  });
}
function showPage(path = "/comunidad") {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/comunidad" element={<CommunityPage />} />
        <Route path="/comunidad/:id" element={<PersonDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}
const urls = () => axios.request.mock.calls.map(([config]) => config.url);
const defaultRequest = ({ url }) => {
  if (url === "colaboradores/buscador")
    return Promise.resolve(response([person, otherPerson]));
  if (url === `colaboradores/${person.id}`)
    return Promise.resolve(response(person));
  if (url === "colectivos/colectivo-propio/proyectos")
    return Promise.resolve(response([project]));
  if (url === "colectivos/colectivo-propio/postulaciones")
    return Promise.resolve(response([]));
  if (url === compatiblePath) return Promise.resolve(response([person]));
  throw new Error(`Petición inesperada: ${url}`);
};
beforeEach(() => {
  actor();
  axios.request.mockReset().mockImplementation(defaultRequest);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each([null, { id: "persona-propia", tipo: "colaboradora" }])(
  "el actor %p consulta personas reales e ignora parámetros exclusivos del colectivo",
  async (value) => {
    actor(value);
    const mock = jest.spyOn(personasMock, "listar");
    showPage("/comunidad?proyecto=ajeno&perfil=inexistente");
    expect(
      await screen.findByRole("link", { name: person.nombreFantasia }),
    ).toHaveAttribute("href", `/comunidad/${person.id}`);
    expect(
      screen.queryByText("Buscar personas compatibles con un perfil"),
    ).toBeNull();
    expect(urls()).toEqual(["colaboradores/buscador"]);
    expect(mock).not.toHaveBeenCalled();
  },
);

test("combina texto y habilidad por HTTP y conserva las opciones aunque no haya coincidencias", async () => {
  axios.request.mockImplementation(config => {
    if (config.url === "colaboradores/buscador?q=automatizo") return Promise.resolve(response([otherPerson]));
    if (config.url === "colaboradores/buscador?q=automatizo&h=react") return Promise.resolve(response([]));
    if (config.url === "colaboradores/buscador?h=react") return Promise.resolve(response([person]));
    return defaultRequest(config);
  });
  showPage();
  await screen.findByText("2 personas en la comunidad");
  userEvent.type(screen.getByRole("searchbox"), "automatizo");
  expect(await screen.findByText("1 personas en la comunidad")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ana Python" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: person.nombreFantasia })).toBeNull();
  userEvent.selectOptions(screen.getByLabelText("Habilidad"), "react");
  expect(await screen.findByText("No encontramos coincidencias")).toBeInTheDocument();
  expect(screen.queryByText("Todavía no hay personas en la comunidad")).toBeNull();
  expect(screen.getByRole("option", { name: "React" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Python" })).toBeInTheDocument();
  userEvent.clear(screen.getByRole("searchbox"));
  expect(await screen.findByRole("link", { name: person.nombreFantasia })).toBeInTheDocument();
  expect(urls()).toEqual([
    "colaboradores/buscador", "colaboradores/buscador?q=automatizo",
    "colaboradores/buscador?q=automatizo&h=react", "colaboradores/buscador?h=react",
  ]);
});

test("espera 400 ms desde la última tecla para buscar en el servidor", async () => {
  jest.useFakeTimers();
  axios.request.mockResolvedValue(response([person, otherPerson]));
  showPage();
  await screen.findByText("2 personas en la comunidad");
  const input = screen.getByRole("searchbox");
  userEvent.type(input, "Ada");
  act(() => jest.advanceTimersByTime(300));
  userEvent.type(input, " Lovelace");
  act(() => jest.advanceTimersByTime(399));
  expect(axios.request).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(1));
  expect(axios.request).toHaveBeenCalledTimes(2);
  expect(axios.request).toHaveBeenLastCalledWith(expect.objectContaining({
    url: "colaboradores/buscador?q=Ada+Lovelace", signal: expect.any(AbortSignal),
  }));
});

test("buscar o filtrar compatibles es local y no vuelve a consultar el perfil", async () => {
  jest.useFakeTimers();
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation(config => config.url === compatiblePath
    ? Promise.resolve(response([person, { ...otherPerson, habilidades: [...person.habilidades, ...otherPerson.habilidades] }]))
    : defaultRequest(config));
  showPage(`/comunidad?proyecto=${project.id}&perfil=perfil-react`);
  await screen.findByText("2 personas compatibles con el perfil");
  userEvent.type(screen.getByRole("searchbox"), "Ada Lovelace");
  expect(screen.getByText("1 personas compatibles con el perfil")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: person.nombreFantasia })).toBeInTheDocument();
  userEvent.selectOptions(screen.getByLabelText("Habilidad"), "python");
  expect(screen.getByText("No encontramos coincidencias")).toBeInTheDocument();
  await act(async () => jest.advanceTimersByTime(450));
  expect(urls()).toEqual(["colectivos/colectivo-propio/proyectos", compatiblePath]);
  userEvent.clear(screen.getByRole("searchbox"));
  expect(screen.getByRole("link", { name: "Ana Python" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: person.nombreFantasia })).toBeNull();
});

test("cancela la búsqueda por texto anterior y descarta su respuesta tardía", async () => {
  let finish, oldSignal;
  axios.request.mockImplementation(config => {
    if (config.url === "colaboradores/buscador?q=primera") {
      oldSignal = config.signal;
      return new Promise(resolve => { finish = resolve; });
    }
    if (config.url === "colaboradores/buscador?q=segunda") return Promise.resolve(response([otherPerson]));
    return defaultRequest(config);
  });
  showPage();
  await screen.findByText("2 personas en la comunidad");
  const input = screen.getByRole("searchbox");
  userEvent.type(input, "primera");
  await waitFor(() => expect(urls()).toContain("colaboradores/buscador?q=primera"));
  userEvent.clear(input);
  userEvent.type(input, "segunda");
  expect(await screen.findByText("1 personas en la comunidad")).toBeInTheDocument();
  expect(oldSignal.aborted).toBe(true);
  await act(async () => finish(response([person])));
  expect(screen.queryByRole("link", { name: person.nombreFantasia })).toBeNull();
  expect(screen.getByRole("link", { name: "Ana Python" })).toBeInTheDocument();
});

test("un error con filtros reintenta la misma consulta sin recurrir al listado sin filtro", async () => {
  axios.request.mockImplementation(config => config.url.endsWith("?q=Ana+Python")
    ? Promise.resolve(response({ message: "Búsqueda no disponible" }, 503)) : defaultRequest(config));
  showPage();
  await screen.findByText("2 personas en la comunidad");
  userEvent.type(screen.getByRole("searchbox"), "Ana Python");
  expect(await screen.findByRole("alert")).toHaveTextContent("Búsqueda no disponible");
  expect(screen.queryByRole("article")).toBeNull();
  axios.request.mockResolvedValue(response([otherPerson]));
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByRole("link", { name: "Ana Python" })).toBeInTheDocument();
  expect(urls()).toEqual(["colaboradores/buscador", "colaboradores/buscador?q=Ana+Python", "colaboradores/buscador?q=Ana+Python"]);
});

test("un 403 de compatibles se informa y reintenta sin consultar la comunidad general", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation(config => config.url === compatiblePath
    ? Promise.resolve(response({ message: "Sin permiso para este perfil" }, 403)) : defaultRequest(config));
  showPage(`/comunidad?proyecto=${project.id}&perfil=perfil-react`);
  expect(await screen.findByRole("alert")).toHaveTextContent("Sin permiso para este perfil");
  expect(urls()).toEqual(["colectivos/colectivo-propio/proyectos", compatiblePath]);
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByRole("link", { name: person.nombreFantasia })).toHaveAttribute(
    "href", `/comunidad/${person.id}?proyecto=${project.id}&perfil=perfil-react`,
  );
  expect(urls()).toEqual(["colectivos/colectivo-propio/proyectos", compatiblePath, compatiblePath]);
});

test("el colectivo carga proyectos propios y delega la compatibilidad al backend", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  const mockSend = jest.spyOn(mensajesService, "enviar");
  showPage();
  await screen.findByRole("option", { name: project.titulo });
  userEvent.selectOptions(screen.getByLabelText("Proyecto"), project.id);
  userEvent.selectOptions(
    screen.getByLabelText("Perfil necesario"),
    "perfil-react",
  );
  expect(
    await screen.findByText("1 personas compatibles con el perfil"),
  ).toBeInTheDocument();
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: compatiblePath,
      signal: expect.any(AbortSignal),
    }),
  );
  expect(urls()).not.toContain("proyectos");
  expect(
    screen.getByRole("link", { name: person.nombreFantasia }),
  ).toHaveAttribute(
    "href",
    `/comunidad/${person.id}?proyecto=${project.id}&perfil=perfil-react`,
  );
  expect(
    screen.queryByText(/Las invitaciones a colaborar estarán disponibles/),
  ).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(axios.request.mock.calls.every(([config]) => !config.method)).toBe(
    true,
  );
  expect(mockSend).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Invitar a colaborar" }),
  ).toBeNull();
  userEvent.selectOptions(screen.getByLabelText("Proyecto"), "");
  expect(
    await screen.findByText("2 personas en la comunidad"),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Perfil necesario")).toHaveValue("");
});

test.each([
  [
    "proyecto=ajeno&perfil=perfil-react",
    /proyecto seleccionado no está disponible/,
  ],
  ["proyecto=proyecto-propio&perfil=ajeno", /perfil seleccionado no pertenece/],
  ["perfil=perfil-react", /proyecto seleccionado no está disponible/],
])("rechaza una selección inválida en la URL: %s", async (params, message) => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  showPage(`/comunidad?${params}`);
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(urls()).toEqual(["colectivos/colectivo-propio/proyectos"]);
  expect(urls()).not.toContain(compatiblePath);
});

test("acepta un enlace directo válido después de verificar los proyectos del colectivo", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  showPage(`/comunidad?proyecto=${project.id}&perfil=perfil-react`);
  expect(
    await screen.findByText("1 personas compatibles con el perfil"),
  ).toBeInTheDocument();
  expect(urls()).toEqual([
    "colectivos/colectivo-propio/proyectos",
    compatiblePath,
  ]);
});

test("sin proyectos propios conserva la comunidad general", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/proyectos")
      ? Promise.resolve(response([]))
      : defaultRequest(config),
  );
  showPage();
  expect(
    await screen.findByText(/Tu colectivo todavía no tiene proyectos/),
  ).toBeInTheDocument();
  expect(
    await screen.findByText("2 personas en la comunidad"),
  ).toBeInTheDocument();
});

test("un proyecto sin perfiles informa el vacío sin consultar compatibles", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/proyectos")
      ? Promise.resolve(response([{ ...project, perfiles: [] }]))
      : defaultRequest(config),
  );
  showPage(`/comunidad?proyecto=${project.id}`);
  expect(
    await screen.findByText(/Este proyecto todavía no tiene perfiles/),
  ).toBeInTheDocument();
  expect(
    await screen.findByText("2 personas en la comunidad"),
  ).toBeInTheDocument();
  expect(urls()).not.toContain(compatiblePath);
});

test("un fallo del selector no bloquea la lectura general y puede reintentarse", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/proyectos")
      ? Promise.resolve(response({ message: "Proyectos no disponibles" }, 503))
      : defaultRequest(config),
  );
  showPage();
  expect(
    await screen.findByText("2 personas en la comunidad"),
  ).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Proyectos no disponibles",
  );
  axios.request.mockImplementation(defaultRequest);
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByRole("option", { name: project.titulo }),
  ).toBeInTheDocument();
});

test("una selección con fallo del servidor no cae al listado general", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockResolvedValue(
    response({ message: "No se pudo cargar el colectivo" }, 404),
  );
  showPage(`/comunidad?proyecto=${project.id}&perfil=perfil-react`);
  expect((await screen.findAllByRole("alert"))[0]).toHaveTextContent(
    "No se pudo cargar el colectivo",
  );
  expect(urls()).toEqual(["colectivos/colectivo-propio/proyectos"]);
});

test("muestra vacío real y error de contrato sin recuperar datos mock", async () => {
  axios.request.mockResolvedValueOnce(response([]));
  const view = showPage();
  expect(
    await screen.findByText("Todavía no hay personas en la comunidad"),
  ).toBeInTheDocument();
  view.unmount();
  axios.request.mockResolvedValueOnce(response([{ id: "incompleta" }]));
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "listado de personas válido",
  );
});

test("informa un error real y permite reintentar sin usar el mock", async () => {
  const mock = jest.spyOn(personasMock, "listar");
  axios.request.mockResolvedValueOnce(
    response({ message: "Comunidad no disponible" }, 503),
  );
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Comunidad no disponible",
  );
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByText("2 personas en la comunidad"),
  ).toBeInTheDocument();
  expect(mock).not.toHaveBeenCalled();
});

test("cancela y descarta la lectura anterior al elegir un perfil", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  let finish;
  let oldSignal;
  axios.request.mockImplementation((config) => {
    if (config.url === "colaboradores/buscador") {
      oldSignal = config.signal;
      return new Promise((resolve) => {
        finish = resolve;
      });
    }
    return defaultRequest(config);
  });
  showPage();
  await screen.findByRole("option", { name: project.titulo });
  userEvent.selectOptions(screen.getByLabelText("Proyecto"), project.id);
  userEvent.selectOptions(
    screen.getByLabelText("Perfil necesario"),
    "perfil-react",
  );
  await screen.findByText("1 personas compatibles con el perfil");
  expect(oldSignal.aborted).toBe(true);
  await act(async () => finish(response([otherPerson])));
  expect(screen.queryByRole("link", { name: "Ana Python" })).toBeNull();
  expect(
    screen.getByRole("link", { name: person.nombreFantasia }),
  ).toBeInTheDocument();
});

test("propaga la cancelación al desmontar", async () => {
  axios.request.mockImplementation(() => new Promise(() => {}));
  const view = showPage();
  await waitFor(() => expect(axios.request).toHaveBeenCalled());
  const signal = axios.request.mock.calls[0][0].signal;
  view.unmount();
  expect(signal.aborted).toBe(true);
});

test("codifica los IDs de las lecturas individuales y compatibles", async () => {
  axios.request
    .mockResolvedValueOnce(response({ ...person, id: "persona/a ?" }))
    .mockResolvedValueOnce(response([person]));
  await colaboradoresService.obtener(
    "persona/a ?",
    new AbortController().signal,
  );
  await proyectosService.personasCompatibles(
    "proyecto/a",
    "perfil?b",
    new AbortController().signal,
  );
  expect(urls()).toEqual([
    "colaboradores/persona%2Fa%20%3F",
    "proyectos/proyecto%2Fa/perfiles/perfil%3Fb/colaboradores-compatibles",
  ]);
});

test("rechaza proyectos ajenos en la respuesta del selector", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/proyectos")
      ? Promise.resolve(response([{ ...project, colectivoId: "otro" }]))
      : defaultRequest(config),
  );
  showPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "proyectos del colectivo en un formato válido",
  );
  expect(screen.queryByRole("option", { name: project.titulo })).toBeNull();
});

test("navega desde una tarjeta al detalle real y muestra contactos de una aceptación anónima", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/postulaciones")
      ? Promise.resolve(response([accepted]))
      : defaultRequest(config),
  );
  showPage();
  userEvent.click(
    await screen.findByRole("link", { name: person.nombreFantasia }),
  );
  expect(
    await screen.findByRole("heading", { name: person.nombreFantasia }),
  ).toBeInTheDocument();
  expect(await screen.findByText("privado@example.com")).toBeInTheDocument();
  expect(urls()).toContain(`colaboradores/${person.id}`);
  expect(urls()).toContain("colectivos/colectivo-propio/postulaciones");
  expect(urls().some((url) => url.includes("medios-de-contacto"))).toBe(false);
});

test.each(["PENDIENTE", "RECHAZADA", "BAJA"])(
  "el estado %s no habilita contactos",
  async (estado) => {
    actor({ id: "colectivo-propio", tipo: "colectivo" });
    axios.request.mockImplementation((config) =>
      config.url.endsWith("/postulaciones")
        ? Promise.resolve(response([{ ...accepted, estado }]))
        : defaultRequest(config),
    );
    showPage(`/comunidad/${person.id}`);
    expect(
      await screen.findByText(/No tenés acceso a los contactos/),
    ).toBeInTheDocument();
    expect(screen.queryByText("privado@example.com")).toBeNull();
  },
);

test("otra aceptación vigente mantiene el acceso y se informa si no hay medios", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/postulaciones")
      ? Promise.resolve(
          response([
            {
              ...accepted,
              estado: "BAJA",
              personaId: null,
              personaColaboradora: null,
            },
            {
              ...accepted,
              personaColaboradora: { id: person.id, mediosDeContacto: [] },
            },
          ]),
        )
      : defaultRequest(config),
  );
  showPage(`/comunidad/${person.id}`);
  expect(
    await screen.findByText("Esta persona no agregó medios de contacto."),
  ).toBeInTheDocument();
});

test("un 403 de postulaciones no intenta obtener contactos por otra ruta", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/postulaciones")
      ? Promise.resolve(response({ message: "Acceso denegado" }, 403))
      : defaultRequest(config),
  );
  showPage(`/comunidad/${person.id}`);
  expect(await screen.findByRole("alert")).toHaveTextContent("Acceso denegado");
  expect(
    await screen.findByRole("heading", { name: person.nombreFantasia }),
  ).toBeInTheDocument();
  expect(urls().some((url) => url.includes("medios-de-contacto"))).toBe(false);
});

test("una aceptación malformada se informa como error y no como falta de permisos", async () => {
  actor({ id: "colectivo-propio", tipo: "colectivo" });
  axios.request.mockImplementation((config) =>
    config.url.endsWith("/postulaciones")
      ? Promise.resolve(response([{ ...accepted, personaColaboradora: null }]))
      : defaultRequest(config),
  );
  showPage(`/comunidad/${person.id}`);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "postulaciones del colectivo en un formato válido",
  );
  expect(screen.queryByText(/No tenés acceso a los contactos/)).toBeNull();
});

test.each([null, { id: person.id, tipo: "colaboradora" }])(
  "detalle público para %p sin consultar postulaciones del colectivo",
  async (value) => {
    actor(value);
    showPage(`/comunidad/${person.id}`);
    expect(
      await screen.findByRole("heading", { name: person.nombreFantasia }),
    ).toBeInTheDocument();
    expect(urls()).toEqual([`colaboradores/${person.id}`]);
    if (value)
      expect(
        screen.getByRole("link", { name: "Administrar mis contactos" }),
      ).toHaveAttribute("href", "/mi-perfil");
  },
);

test("el detalle conserva el 404 real y permite reintentar", async () => {
  axios.request.mockResolvedValueOnce(
    response({ message: "Persona no encontrada" }, 404),
  );
  showPage(`/comunidad/${person.id}`);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Persona no encontrada",
  );
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(
    await screen.findByRole("heading", { name: person.nombreFantasia }),
  ).toBeInTheDocument();
});
