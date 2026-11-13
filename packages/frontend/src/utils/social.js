export const PLATAFORMAS = ["GITHUB", "GITLAB", "LINKEDIN", "INSTAGRAM", "FACEBOOK", "X", "TIKTOK", "YOUTUBE"];
export const REDES_SOCIALES = ["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X", "TIKTOK", "YOUTUBE", "GITHUB", "GITLAB"];

const HOSTS = {
  GITHUB: ["github.com", "www.github.com"],
  GITLAB: ["gitlab.com", "www.gitlab.com"],
  LINKEDIN: ["linkedin.com", "www.linkedin.com"],
  INSTAGRAM: ["instagram.com", "www.instagram.com"],
  FACEBOOK: ["facebook.com", "www.facebook.com", "fb.com", "www.fb.com"],
  X: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
  TIKTOK: ["tiktok.com", "www.tiktok.com"],
  YOUTUBE: ["youtube.com", "www.youtube.com", "youtu.be"],
};
const PREFIX = {
  GITHUB: "https://github.com/", GITLAB: "https://gitlab.com/",
  LINKEDIN: "https://www.linkedin.com/in/", INSTAGRAM: "https://www.instagram.com/",
  FACEBOOK: "https://www.facebook.com/", X: "https://x.com/",
  TIKTOK: "https://www.tiktok.com/@", YOUTUBE: "https://www.youtube.com/@",
};

export function urlRed({ tipo, url, nombreUsuario }) {
  if (!HOSTS[tipo]) return null;
  const valor = String(url || nombreUsuario || "").trim();
  if (!valor) return null;
  if (/^https?:\/\//i.test(valor)) {
    try {
      const parsed = new URL(valor);
      return parsed.protocol === "https:" && !parsed.username && !parsed.password && !parsed.port && HOSTS[tipo].includes(parsed.hostname.toLowerCase()) ? parsed.href : null;
    } catch { return null; }
  }
  const usuario = valor.replace(/^@/, "");
  if (!/^[\w.-]{1,80}$/.test(usuario)) return null;
  return `${PREFIX[tipo]}${encodeURIComponent(usuario)}`;
}
