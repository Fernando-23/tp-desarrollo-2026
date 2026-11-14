import { z } from "zod";

// Sólo enlaces públicos: nunca tokens OAuth, contraseñas ni URL de javascript:.
export const REDES_PERMITIDAS = Object.freeze({
  LINKEDIN: ["linkedin.com", "www.linkedin.com"],
  INSTAGRAM: ["instagram.com", "www.instagram.com"],
  FACEBOOK: ["facebook.com", "www.facebook.com", "fb.com", "www.fb.com"],
  X: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
  TIKTOK: ["tiktok.com", "www.tiktok.com"],
  YOUTUBE: ["youtube.com", "www.youtube.com", "youtu.be"],
  GITHUB: ["github.com", "www.github.com"],
  GITLAB: ["gitlab.com", "www.gitlab.com"],
});

export const redSocialSchema = z.object({
  tipo: z.enum(Object.keys(REDES_PERMITIDAS)),
  url: z.string().trim().max(300).refine(valor => {
    try {
      const u = new URL(valor);
      const tipo = Object.entries(REDES_PERMITIDAS).find(([, hosts]) => hosts.includes(u.hostname.toLowerCase()));
      return u.protocol === "https:" && !u.username && !u.password && !u.port && !!tipo;
    } catch { return false; }
  }, "Ingresá un enlace HTTPS válido de una red social soportada."),
}).strict().superRefine(({ tipo, url }, ctx) => {
  try {
    if (!REDES_PERMITIDAS[tipo].includes(new URL(url).hostname.toLowerCase())) {
      ctx.addIssue({ code: "custom", path: ["url"], message: `El enlace no corresponde a ${tipo}.` });
    }
  } catch { /* La validación anterior devuelve el mensaje de URL inválida. */ }
});

export const redesSocialesSchema = z.array(redSocialSchema).max(8)
  .refine(redes => new Set(redes.map(red => red.tipo)).size === redes.length,
    "No se puede repetir la misma red social.");
