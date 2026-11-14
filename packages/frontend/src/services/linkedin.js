import { request } from "./http";

const apiBase = (process.env.REACT_APP_API_URL?.trim() || "http://localhost:8000/api").replace(/\/+$/, "");
export const linkedinService = {
  estado: signal => request("/linkedin/estado", { signal }),
  conectar: () => { window.location.assign(`${apiBase}/linkedin/conectar`); },
  desconectar: () => request("/linkedin/conexion", { method: "DELETE" }),
  publicar: proyectoId => request("/linkedin/publicaciones", { method: "POST", body: { proyectoId } }),
  publicarProyecto: (proyectoId, texto) => request(`/linkedin/proyectos/${encodeURIComponent(proyectoId)}/publicar`, { method: "POST", body: { texto } }),
};
