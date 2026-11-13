import {
  createCipheriv, createDecipheriv, createHmac,
  randomBytes, randomUUID
} from "node:crypto";

export function generarSecreto() {
  return randomBytes(32).toString("hex");
}

function claveMaestra() {
  const raw = process.env.WEBHOOK_ENCRYPTION_KEY;
  if (!raw || !/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error("WEBHOOK_ENCRYPTION_KEY debe contener 64 caracteres hexadecimales");
  }
  return Buffer.from(raw, "hex");
}

export function cifrarSecreto(secreto) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", claveMaestra(), iv);
  const contenido = Buffer.concat([
    cipher.update(secreto, "utf8"),
    cipher.final()
  ]);
  return [iv, cipher.getAuthTag(), contenido]
    .map(x => x.toString("base64url")).join(".");
}

export function descifrarSecreto(cifrado) {
  const [iv, tag, contenido] = cifrado.split(".").map(
    x => Buffer.from(x, "base64url")
  );
  const decipher = createDecipheriv("aes-256-gcm", claveMaestra(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(contenido),
    decipher.final()
  ]).toString("utf8");
}

export function firmarMensaje(secreto, cuerpo) {
  return "sha256=" + createHmac("sha256", secreto)
    .update(cuerpo, "utf8").digest("hex");
}

export { randomUUID };
