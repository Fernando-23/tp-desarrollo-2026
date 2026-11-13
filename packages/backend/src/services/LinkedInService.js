import { randomBytes } from "node:crypto";
import { DomainError } from "../domain/errors/DomainError.js";
import { LinkedInConexionModel } from "../models/LinkedInConexionModel.js";
import { PostulacionModel } from "../models/PostulacionModel.js";
import { ProyectoModel } from "../models/ProyectoModel.js";
import { cifrarToken, descifrarToken, claveLinkedInDisponible } from "./LinkedInCrypto.js";

const LIMITE_TIEMPO = 10000;
const AUTORIZACION = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN = "https://www.linkedin.com/oauth/v2/accessToken";
const USERINFO = "https://api.linkedin.com/v2/userinfo";
const PUBLICAR = "https://api.linkedin.com/v2/ugcPosts";

export function armarTextoLogro(proyecto, perfil) {
  const titulo = String(proyecto.titulo || "Proyecto colaborativo").slice(0, 140);
  const rol = String(perfil?.nombre || "persona colaboradora").slice(0, 100);
  const ultimoHito = [...(proyecto.hitos || [])].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0];
  const terminado = proyecto.estado === "CERRADO";
  const intro = terminado ? `¡Concluimos el proyecto «${titulo}»!` : `Estoy colaborando en «${titulo}».`;
  const avance = ultimoHito ? ` Avance registrado: ${ultimoHito.porcentajeConcrecion}%.` : "";
  return `${intro} Participé como ${rol}.${avance} Gracias al equipo de Código a Voluntad por construir tecnología con impacto social. #Voluntariado #Tecnología #CódigoAVoluntad`;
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
      // No mostramos respuesta externa: puede incluir información del proveedor.
      if (response.status === 401 || response.status === 403) {
        throw new DomainError("LinkedIn rechazó la autorización. Volvé a conectar tu cuenta y verificá los permisos de la app.", 403);
      }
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

  async publicarLogro(personaId, proyectoId) {
    this.exigirConfiguracion();
    const conexion = await this.conexionModel.findById(personaId).select("+tokenCifrado").lean();
    if (!conexion || new Date(conexion.venceEl).getTime() <= Date.now()) {
      throw new DomainError("Conectá de nuevo tu cuenta de LinkedIn antes de publicar.", 409);
    }
    const postulacion = await this.postulacionModel.findOne({
      personaColaboradoraId: personaId, proyectoId, estado: "ACEPTADA", esAnonima: false,
    }).lean();
    if (!postulacion) throw new DomainError("Solo podés publicar una participación aceptada y no anónima.", 403);
    const proyecto = await this.proyectoModel.findById(proyectoId).lean();
    if (!proyecto) throw new DomainError("No se encontró el proyecto.", 404);
    const perfil = (proyecto.perfiles || []).find(item => String(item._id) === String(postulacion.perfilId));
    if (!perfil) throw new DomainError("El perfil de esa colaboración ya no está vigente.", 409);
    const texto = armarTextoLogro(proyecto, perfil);
    const body = {
      author: `urn:li:person:${conexion.miembroId}`,
      lifecycleState: "PUBLISHED",
      specificContent: { "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: texto }, shareMediaCategory: "NONE",
      } },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    };
    const response = await this.pedir(PUBLICAR, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${descifrarToken(conexion.tokenCifrado)}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(body),
    }, "la publicación");
    return { publicado: true, publicacionId: response.headers.get("x-restli-id") || null, texto };
  }
}
