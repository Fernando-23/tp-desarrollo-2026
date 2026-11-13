import { describe, expect, jest, test, beforeEach, afterEach } from "@jest/globals";
import { LinkedInService, armarTextoLogro } from "../../services/LinkedInService.js";
import { cifrarToken, descifrarToken } from "../../services/LinkedInCrypto.js";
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
  for (const key of ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_REDIRECT_URI", "LINKEDIN_ENCRYPTION_KEY"]) {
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
      titulo: "Proyecto social", estado: "PUBLICADO", perfiles: [{ _id: "rol", nombre: "Desarrollo UX" }], hitos: [],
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
    expect(url).toBe("https://api.linkedin.com/v2/ugcPosts");
    expect(options.headers.Authorization).toBe("Bearer token-secreto");
    const body = JSON.parse(options.body);
    expect(body.author).toBe("urn:li:person:linked-user");
    expect(body.specificContent["com.linkedin.ugc.ShareContent"].shareCommentary.text).toContain("Proyecto social");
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
