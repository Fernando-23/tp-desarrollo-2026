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
  // Crea el colectivo o la persona junto con su usuario y deja la sesión iniciada.
  // datos: { email, password, rol: "COLECTIVO", colectivo }
  //     o  { email, password, rol: "COLABORADORA", persona }
  registrar: (datos) =>
    request("/auth/registro", { method: "POST", body: datos }),
  salir: () => request("/auth/logout", { method: "POST" }),
  // Responde igual exista o no la cuenta: no revela qué emails están registrados.
  solicitarRecuperacion: (email) =>
    request("/auth/recuperacion", { method: "POST", body: { email } }),
  // Cambia la contraseña con el token del enlace y deja la sesión iniciada.
  restablecerContrasena: (token, password) =>
    request("/auth/restablecer", {
      method: "POST",
      body: { token, password },
    }),
};
