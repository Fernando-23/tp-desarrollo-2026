import { randomUUID } from "node:crypto";
import { DomainError } from "./errors/DomainError.js";
import { RolUsuario } from "./enums/RolUsuario.js";

// Credencial de acceso a la plataforma. El actor es el Colectivo o la PersonaColaboradora
// en cuyo nombre actúa el usuario. No confundir con Cuenta (GitHub/GitLab de la persona).
export class Usuario {
  constructor({ id, email, passwordHash, rol, actorId }) {
    if (typeof email !== "string" || !email.trim()) throw new DomainError("El usuario debe tener un email");
    if (typeof passwordHash !== "string" || !passwordHash) throw new DomainError("El usuario debe tener una contraseña");
    if (!Object.values(RolUsuario).includes(rol)) throw new DomainError(`Rol de usuario inválido: ${rol}`);
    if (typeof actorId !== "string" || !actorId) throw new DomainError("El usuario debe estar asociado a un colectivo o persona colaboradora");

    this.id = id ?? randomUUID();
    this.email = Usuario.normalizarEmail(email);
    this.passwordHash = passwordHash;
    this.rol = rol;
    this.actorId = actorId;
  }

  static normalizarEmail(email) {
    return email.trim().toLowerCase();
  }
}
