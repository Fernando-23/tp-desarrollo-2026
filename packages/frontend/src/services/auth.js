import { request } from "./http";

// La sesión vive en la cookie httpOnly "cav_token": el front nunca ve el token.
// Las respuestas traen { id, email, rol, actorId }.
export const authService = {
  // Devuelve null cuando no hay una sesión iniciada.
  sesion: async (signal) => {
    try {
      return await request("/auth/sesion", { signal });
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  },
  ingresar: (email, password) =>
    request("/auth/login", { method: "POST", body: { email, password } }),
  salir: () => request("/auth/logout", { method: "POST" }),
};
