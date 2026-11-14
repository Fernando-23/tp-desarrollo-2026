import { describe, expect, jest, test, beforeEach, afterEach } from "@jest/globals";
import { LinkedInService, armarTextoLogro, armarTextoProyecto } from "../../services/LinkedInService.js";
import { cifrarToken, descifrarToken } from "../../services/LinkedInCrypto.js";
import { RolUsuario } from "../../domain/enums/RolUsuario.js";
import { redesSocialesSchema } from "../../schemas/RedesSocialesSchema.js";

const proyectoId = "014e8f92-5288-40af-a02b-14f352e02df6";
const idPersona = "persona-test";
const oldEnv = { ...process.env };
beforeEach(() => {
  process.env.LINKEDIN_CLIENT_ID = "cliente-demo";
  process.env.LINKEDIN_CLIENT_SECRET = "secreto-demo";
  process.env.LINKEDIN_REDIRECT_URI = "https://ejemplo.test/api/linkedin/callback";
  process.env.LINKEDIN_ENCRYPTION_KEY = "a".repeat(64);
});
afterEach(() => {
  for (const key of ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_REDIRECT_URI", "LINKEDIN_ENCRYPTION_KEY", "LINKEDIN_PUBLIC_APP_URL", "LINKEDIN_API_VERSION"]) {
    if (oldEnv[key] === undefined) delete process.env[key]; else process.env[key] = oldEnv[key];
  }
});

function caso({ aceptada = true, anonima = false } = {}) {
  const solicitud = jest.fn(async () => ({
    ok: true,
    status: 201,
    headers: { get: () => "urn:li:ugcPost:123" },
  }));
  const conexionModel = {
    findById: jest.fn(() => ({ select: () => ({ lean: async () => ({
      miembroId: "linked-user",
      tokenCifrado: cifrarToken("token-secreto"),
      venceEl: new Date(Date.now() + 600000),
    }) }) })),
  };
  const postulacionModel = {
    findOne: jest.fn(() => ({ lean: async () => aceptada ? { perfilId: "rol", esAnonima: anonima } : null })),
  };
  const proyectoModel = {
    findById: jest.fn(() => ({ lean: async () => ({
      _id: proyectoId, titulo: "Proyecto social", descripcion: "Una iniciativa para el barrio", colectivoId: "ong", estado: "PUBLICADO", perfiles: [{ _id: "rol", nombre: "Desarrollo UX" }], hitos: [],
    }) })),
  };
  const service = new LinkedInService({ conexionModel, postulacionModel, proyectoModel, solicitar: solicitud });
  return { service, solicitud, postulacionModel };
}

describe("LinkedIn: publicación explícita de logros", () => {
  test("cifra y descifra los tokens", () => {
    const cifrado = cifrarToken("prueba-token");
    expect(cifrado).not.toContain("prueba-token");
    expect(descifrarToken(cifrado)).toBe("prueba-token");
  });
  test("verifica rol aceptado y no anónimo y publica en nombre del miembro", async () => {
    const { service, solicitud, postulacionModel } = caso();
    const respuesta = await service.publicarLogro(idPersona, proyectoId);
    expect(respuesta.publicado).toBe(true);
    expect(postulacionModel.findOne).toHaveBeenCalledWith(expect.objectContaining({
      personaColaboradoraId: idPersona, proyectoId, estado: "ACEPTADA", esAnonima: false,
    }));
    const [url, options] = solicitud.mock.calls[0];
    expect(url).toBe("https://api.linkedin.com/rest/posts");
    expect(options.headers["Linkedin-Version"]).toBe("202610");
    expect(options.headers.Authorization).toBe("Bearer token-secreto");
    const body = JSON.parse(options.body);
    expect(body.author).toBe("urn:li:person:linked-user");
    expect(body.commentary).toContain("Proyecto social");
    expect(body.visibility).toBe("PUBLIC");
    expect(body.distribution.feedDistribution).toBe("MAIN_FEED");
  });
  test("rechaza publicar sin participación válida y no llama a LinkedIn", async () => {
    const { service, solicitud } = caso({ aceptada: false });
    await expect(service.publicarLogro(idPersona, proyectoId)).rejects.toThrow(/aceptada/);
    expect(solicitud).not.toHaveBeenCalled();
  });
  test("el texto no afirma finalización si el proyecto está publicado", () => {
    expect(armarTextoLogro({ titulo: "Voluntariado", estado: "PUBLICADO", hitos: [] }, { nombre: "Tester" }))
      .toContain("Estoy colaborando");
  });
});

describe("Validación de redes de colectivos", () => {
  test("acepta enlaces HTTPS del dominio correcto", () => {
    expect(redesSocialesSchema.safeParse([{ tipo: "LINKEDIN", url: "https://www.linkedin.com/company/ong" }]).success).toBe(true);
  });
  test("rechaza URLs de otros dominios y esquemas peligrosos", () => {
    expect(redesSocialesSchema.safeParse([{ tipo: "LINKEDIN", url: "https://sitio-no-real.com/" }]).success).toBe(false);
    expect(redesSocialesSchema.safeParse([{ tipo: "INSTAGRAM", url: "javascript:alert(1)" }]).success).toBe(false);
    expect(redesSocialesSchema.safeParse([{ tipo: "FACEBOOK", url: "https://facebook.com.evil.test/" }]).success).toBe(false);
  });
  test("no permite redes repetidas", () => {
    const link = { tipo: "X", url: "https://x.com/ong" };
    expect(redesSocialesSchema.safeParse([link, link]).success).toBe(false);
  });
});


describe("LinkedIn: difusión de proyectos con mensaje editable", () => {
  test("construye un mensaje con descripción, hashtags y URL", () => {
    const mensaje = armarTextoProyecto({ _id: proyectoId, titulo: "Huerta social", descripcion: "Trabajamos en equipo" }, "https://codigo.example");
    expect(mensaje).toContain("Huerta social");
    expect(mensaje).toContain("Trabajamos en equipo");
    expect(mensaje).toContain(`https://codigo.example/proyectos/${proyectoId}`);
    expect(mensaje).toContain("#CódigoAVoluntad");
  });
  test("publica un proyecto público sin exigir postulación aceptada", async () => {
    const { service, solicitud, postulacionModel } = caso({ aceptada: false });
    process.env.LINKEDIN_PUBLIC_APP_URL = "https://codigo.example";
    try {
      const resultado = await service.publicarProyecto(idPersona, proyectoId, RolUsuario.COLABORADORA);
      expect(resultado.publicado).toBe(true);
      expect(postulacionModel.findOne).not.toHaveBeenCalled();
      const [url, opciones] = solicitud.mock.calls[0];
      expect(url).toBe("https://api.linkedin.com/rest/posts");
      const body = JSON.parse(opciones.body);
      expect(body.commentary).toContain(`https://codigo.example/proyectos/${proyectoId}`);
      expect(body.author).toBe("urn:li:person:linked-user");
    } finally {
      delete process.env.LINKEDIN_PUBLIC_APP_URL;
    }
  });

  test("envía el texto personalizado exactamente como lo confirmó el usuario", async () => {
    const { service, solicitud } = caso();
    const mensaje = "Mi publicación personalizada\n\n#Voluntariado";
    const resultado = await service.publicarProyecto(idPersona, proyectoId, RolUsuario.COLABORADORA, mensaje);
    expect(resultado.texto).toBe(mensaje);
    expect(JSON.parse(solicitud.mock.calls[0][1].body).commentary).toBe(mensaje);
  });
  test("no publica textos vacíos o mayores a 3000 caracteres", async () => {
    const { service, solicitud } = caso();
    await expect(service.publicarProyecto(idPersona, proyectoId, RolUsuario.COLABORADORA, "   ")).rejects.toThrow(/mensaje/);
    await expect(service.publicarProyecto(idPersona, proyectoId, RolUsuario.COLABORADORA, "x".repeat(3001))).rejects.toThrow(/mensaje/);
    expect(solicitud).not.toHaveBeenCalled();
  });
  test("no agrega direcciones localhost a publicaciones por defecto", () => {
    const texto = armarTextoProyecto({ _id: proyectoId, titulo: "Proyecto local", descripcion: "Una iniciativa" }, "http://localhost:3001");
    expect(texto).toContain("Proyecto local");
    expect(texto).not.toContain("localhost");
    expect(texto).not.toContain("http://");
  });
  test("mantiene los permisos del colectivo aunque el mensaje sea personalizado", async () => {
    const { service, solicitud } = caso();
    await expect(service.publicarProyecto("otro-colectivo", proyectoId, RolUsuario.COLECTIVO, "Mi mensaje"))
      .rejects.toThrow(/tu colectivo/);
    expect(solicitud).not.toHaveBeenCalled();
  });
  test("el colectivo solo puede publicar sus propios proyectos", async () => {
    const { service, solicitud } = caso();
    await expect(service.publicarProyecto("otro-colectivo", proyectoId, RolUsuario.COLECTIVO))
      .rejects.toThrow(/tu colectivo/);
    expect(solicitud).not.toHaveBeenCalled();
    const resultado = await service.publicarProyecto("ong", proyectoId, RolUsuario.COLECTIVO);
    expect(resultado.publicado).toBe(true);
  });
  test("rechaza un proyecto inexistente sin llamar a LinkedIn", async () => {
    const { service, solicitud } = caso();
    service.proyectoModel.findById.mockReturnValue({ lean: async () => null });
    await expect(service.publicarProyecto(idPersona, proyectoId, RolUsuario.COLABORADORA)).rejects.toThrow(/proyecto público/);
    expect(solicitud).not.toHaveBeenCalled();
  });
  test("rechaza un proyecto que no esté publicado", async () => {
    const { service, solicitud } = caso();
    service.proyectoModel.findById.mockReturnValue({ lean: async () => ({ estado: "BORRADOR" }) });
    await expect(service.publicarProyecto(idPersona, proyectoId, RolUsuario.COLABORADORA)).rejects.toThrow(/proyecto público/);
    expect(solicitud).not.toHaveBeenCalled();
  });
});
