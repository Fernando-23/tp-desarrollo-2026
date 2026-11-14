import { randomBytes } from "node:crypto";
import { DomainError } from "../domain/errors/DomainError.js";
import { RolUsuario } from "../domain/enums/RolUsuario.js";
import { LinkedInConexionModel } from "../models/LinkedInConexionModel.js";
import { PostulacionModel } from "../models/PostulacionModel.js";
import { ProyectoModel } from "../models/ProyectoModel.js";
import { cifrarToken, descifrarToken, claveLinkedInDisponible } from "./LinkedInCrypto.js";

const LIMITE_TIEMPO = 10000;
const AUTORIZACION = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN = "https://www.linkedin.com/oauth/v2/accessToken";
const USERINFO = "https://api.linkedin.com/v2/userinfo";
// Posts API reemplaza a la API antigua /v2/ugcPosts.
const PUBLICAR = "https://api.linkedin.com/rest/posts";
const VERSION_PREDETERMINADA = "202610";

const limpiar = (valor, limite) => String(valor || "").replace(/\s+/g, " ").trim().slice(0, limite);

export function armarTextoLogro(proyecto, perfil) {
  const titulo = limpiar(proyecto.titulo, 140) || "Proyecto colaborativo";
  const rol = limpiar(perfil?.nombre, 100) || "persona colaboradora";
  const ultimoHito = [...(proyecto.hitos || [])].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0];
  const terminado = proyecto.estado === "CERRADO";
  const intro = terminado ? `¡Concluimos el proyecto «${titulo}»!` : `Estoy colaborando en «${titulo}».`;
  const avance = ultimoHito ? ` Avance registrado: ${ultimoHito.porcentajeConcrecion}%.` : "";
  return `${intro} Participé como ${rol}.${avance} Gracias al equipo de Código a Voluntad por construir tecnología con impacto social. #Voluntariado #Tecnología #CódigoAVoluntad`;
}

// No publicar enlaces internos o de desarrollo en una red social pública.
function urlPublicaProyecto(proyecto, basePublica) {
  if (!basePublica) return "";
  let url;
  try {
    url = new URL(basePublica);
  } catch {
    return "";
  }
  const host = url.hostname.toLowerCase();
  const esLocal = host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
    host === "127.0.0.1" || host.startsWith("127.") || host === "0.0.0.0" || host === "[::1]" ||
    host.startsWith("192.168.") || host.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  if (url.protocol !== "https:" || esLocal) return "";
  return new URL(`/proyectos/${encodeURIComponent(proyecto._id || proyecto.id)}`, url).toString();
}

export function armarTextoProyecto(proyecto, basePublica) {
  const titulo = limpiar(proyecto.titulo, 140) || "Proyecto colaborativo";
  const descripcion = limpiar(proyecto.descripcion, 400);
  const enlace = urlPublicaProyecto(proyecto, basePublica);
  return [
    `Te comparto «${titulo}», un proyecto de Código a Voluntad.`,
    descripcion,
    "Conocé esta iniciativa y ayudanos a generar impacto social.",
    enlace,
    "#Voluntariado #CódigoAVoluntad",
  ].filter(Boolean).join("\n\n");
}

export class LinkedInService {
  constructor({ conexionModel = LinkedInConexionModel, postulacionModel = PostulacionModel,
    proyectoModel = ProyectoModel, solicitar = globalThis.fetch } = {}) {
    this.conexionModel = conexionModel;
    this.postulacionModel = postulacionModel;
    this.proyectoModel = proyectoModel;
    this.solicitar = solicitar;
  }

  configurado() {
    return !!(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET &&
      process.env.LINKEDIN_REDIRECT_URI && claveLinkedInDisponible());
  }

  exigirConfiguracion() {
    if (!this.configurado()) throw new DomainError("LinkedIn requiere configurar Client ID, Client Secret, Redirect URI y clave de cifrado en el backend.", 503);
  }

  iniciar() {
    this.exigirConfiguracion();
    const state = randomBytes(32).toString("hex");
    const params = new URLSearchParams({
      response_type: "code",
      client_id: process.env.LINKEDIN_CLIENT_ID,
      redirect_uri: process.env.LINKEDIN_REDIRECT_URI,
      scope: "openid profile w_member_social",
      state,
    });
    return { state, url: `${AUTORIZACION}?${params}` };
  }

  async pedir(url, options, etiqueta) {
    let response;
    try {
      response = await this.solicitar(url, { ...options, signal: AbortSignal.timeout(LIMITE_TIEMPO) });
    } catch {
      throw new DomainError(`No fue posible comunicarse con LinkedIn (${etiqueta}).`, 502);
    }
    if (!response.ok) {
      // No exponemos el cuerpo de la respuesta externa: puede contener datos sensibles.
      if (response.status === 401 || response.status === 403) {
        throw new DomainError("LinkedIn rechazó la autorización. Volvé a conectar tu cuenta y verificá los permisos de la app.", 403);
      }
      if (response.status === 429) throw new DomainError("LinkedIn alcanzó su límite de solicitudes. Reintentá más tarde.", 429);
      throw new DomainError(`LinkedIn no pudo completar ${etiqueta} (HTTP ${response.status}).`, 502);
    }
    return response;
  }

  async finalizar(personaId, codigo) {
    this.exigirConfiguracion();
    const cuerpo = new URLSearchParams({
      grant_type: "authorization_code",
      code: codigo,
      redirect_uri: process.env.LINKEDIN_REDIRECT_URI,
      client_id: process.env.LINKEDIN_CLIENT_ID,
      client_secret: process.env.LINKEDIN_CLIENT_SECRET,
    });
    const tokenResponse = await this.pedir(TOKEN, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: cuerpo,
    }, "la conexión");
    const token = await tokenResponse.json();
    if (!token.access_token || !Number.isFinite(Number(token.expires_in)) || Number(token.expires_in) <= 0) {
      throw new DomainError("LinkedIn devolvió credenciales incompletas.", 502);
    }
    const usuarioResponse = await this.pedir(USERINFO, {
      headers: { Authorization: `Bearer ${token.access_token}` },
    }, "la identificación");
    const usuario = await usuarioResponse.json();
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(usuario.sub || "")) {
      throw new DomainError("LinkedIn no devolvió un identificador válido.", 502);
    }
    await this.conexionModel.findByIdAndUpdate(personaId, {
      $set: {
        miembroId: usuario.sub,
        tokenCifrado: cifrarToken(token.access_token),
        venceEl: new Date(Date.now() + Number(token.expires_in) * 1000),
      },
    }, { upsert: true, runValidators: true });
  }

  async estado(personaId) {
    const doc = await this.conexionModel.findById(personaId).lean();
    return {
      configurado: this.configurado(),
      conectado: !!doc && new Date(doc.venceEl).getTime() > Date.now(),
      venceEl: doc?.venceEl ?? null,
    };
  }

  async desconectar(personaId) {
    await this.conexionModel.deleteOne({ _id: personaId });
  }

  async conexionActiva(personaId) {
    this.exigirConfiguracion();
    const conexion = await this.conexionModel.findById(personaId).select("+tokenCifrado").lean();
    if (!conexion || new Date(conexion.venceEl).getTime() <= Date.now()) {
      throw new DomainError("Conectá de nuevo tu cuenta de LinkedIn antes de publicar.", 409);
    }
    return conexion;
  }

  async publicarTexto(conexion, texto) {
    if (typeof texto !== "string" || !texto.trim() || texto.length > 3000) {
      throw new DomainError("El mensaje debe tener entre 1 y 3000 caracteres.");
    }
    const version = process.env.LINKEDIN_API_VERSION || VERSION_PREDETERMINADA;
    if (!/^20\d{4}$/.test(version)) throw new DomainError("LINKEDIN_API_VERSION debe tener formato YYYYMM.", 503);
    const body = {
      author: `urn:li:person:${conexion.miembroId}`,
      commentary: texto.trim(),
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    };
    const response = await this.pedir(PUBLICAR, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${descifrarToken(conexion.tokenCifrado)}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "Linkedin-Version": version,
      },
      body: JSON.stringify(body),
    }, "la publicación");
    return { publicado: true, publicacionId: response.headers.get("x-restli-id") || null, texto: texto.trim() };
  }

  async publicarLogro(personaId, proyectoId) {
    const conexion = await this.conexionActiva(personaId);
    const postulacion = await this.postulacionModel.findOne({
      personaColaboradoraId: personaId, proyectoId, estado: "ACEPTADA", esAnonima: false,
    }).lean();
    if (!postulacion) throw new DomainError("Solo podés publicar una participación aceptada y no anónima.", 403);
    const proyecto = await this.proyectoModel.findById(proyectoId).lean();
    if (!proyecto) throw new DomainError("No se encontró el proyecto.", 404);
    const perfil = (proyecto.perfiles || []).find(item => String(item._id) === String(postulacion.perfilId));
    if (!perfil) throw new DomainError("El perfil de esa colaboración ya no está vigente.", 409);
    return this.publicarTexto(conexion, armarTextoLogro(proyecto, perfil));
  }

  async publicarProyecto(actorId, proyectoId, rol, textoPersonalizado) {
    if (![RolUsuario.COLABORADORA, RolUsuario.COLECTIVO].includes(rol)) {
      throw new DomainError("Solo las cuentas autorizadas pueden compartir proyectos.", 403);
    }
    const conexion = await this.conexionActiva(actorId);
    const proyecto = await this.proyectoModel.findById(proyectoId).lean();
    if (!proyecto || !["PUBLICADO", "CERRADO"].includes(proyecto.estado)) {
      throw new DomainError("No se encontró un proyecto público para compartir.", 404);
    }
    if (rol === RolUsuario.COLECTIVO && String(proyecto.colectivoId) !== String(actorId)) {
      throw new DomainError("Solo podés publicar proyectos de tu colectivo.", 403);
    }
    const base = process.env.LINKEDIN_PUBLIC_APP_URL || process.env.LINKEDIN_FRONTEND_URL;
    const texto = textoPersonalizado === undefined ? armarTextoProyecto(proyecto, base) : textoPersonalizado;
    return this.publicarTexto(conexion, texto);
  }
}
