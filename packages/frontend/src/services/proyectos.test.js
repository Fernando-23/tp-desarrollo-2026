import axios from "axios";
import { proyectosService } from "./proyectos";

jest.mock("axios", () => ({ create: jest.fn().mockReturnThis(), request: jest.fn(), isCancel: () => false }));
const project = {
  id: "proyecto", titulo: "Mapa", descripcion: "Proyecto comunitario", estado: "PUBLICADO",
  perfiles: [{ id: "perfil", habilidadesRequeridas: ["react"], postulacionesAceptadas: [{ id: "aceptada", personaId: null, esAnonima: true }] }],
};
beforeEach(() => jest.clearAllMocks());

test.each(["", "   ", " Mapa [solidario] "])("compatibles codifica persona y texto %p, y propaga signal", async query => {
  const signal = new AbortController().signal;
  axios.request.mockResolvedValue({ status: 200, data: [project] });
  await expect(proyectosService.compatibles("persona/id", signal, query)).resolves.toEqual([project]);
  expect(axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: `proyectos/compatibles?colaboradorId=persona%2Fid${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`, signal,
  }));
});

test.each([null, {}, [null], [{ ...project, perfiles: null }], [{ ...project, perfiles: [{ id: "perfil" }] }], [{ ...project, titulo: null }]].map(data => [data]))("rechaza una respuesta incompatible con las tarjetas: %p", async data => {
  axios.request.mockResolvedValue({ status: 200, data });
  await expect(proyectosService.compatibles("persona")).rejects.toThrow(/formato válido/);
  expect(axios.request).toHaveBeenCalledTimes(1);
});

test("el vacío es válido y los errores HTTP no disparan consultas alternativas", async () => {
  axios.request.mockResolvedValueOnce({ status: 200, data: [] });
  await expect(proyectosService.compatibles("persona")).resolves.toEqual([]);
  axios.request.mockResolvedValueOnce({ status: 404, data: { message: "Colaborador no encontrado" } });
  await expect(proyectosService.compatibles("persona")).rejects.toMatchObject({ status: 404 });
  expect(axios.request).toHaveBeenCalledTimes(2);
});
