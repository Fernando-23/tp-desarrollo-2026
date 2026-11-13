import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

function clave() {
  const valor = process.env.LINKEDIN_ENCRYPTION_KEY || process.env.WEBHOOK_ENCRYPTION_KEY;
  if (!valor || !/^[0-9a-fA-F]{64}$/.test(valor)) {
    throw new Error("LINKEDIN_ENCRYPTION_KEY (o WEBHOOK_ENCRYPTION_KEY) debe contener 64 caracteres hexadecimales");
  }
  return Buffer.from(valor, "hex");
}
export function claveLinkedInDisponible() {
  const valor = process.env.LINKEDIN_ENCRYPTION_KEY || process.env.WEBHOOK_ENCRYPTION_KEY;
  return !!valor && /^[0-9a-fA-F]{64}$/.test(valor);
}
export function cifrarToken(token) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", clave(), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(x => x.toString("base64url")).join(".");
}
export function descifrarToken(texto) {
  const partes = texto.split(".");
  if (partes.length !== 3) throw new Error("Token cifrado inválido");
  const [iv, tag, data] = partes.map(x => Buffer.from(x, "base64url"));
  if (iv.length !== 12 || tag.length !== 16) throw new Error("Token cifrado inválido");
  const decipher = createDecipheriv("aes-256-gcm", clave(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
