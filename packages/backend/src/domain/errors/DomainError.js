// Clase base de todos los errores de negocio. El errorHandler solo necesita conocer esta clase.
export class DomainError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.timestamp = new Date().toISOString();
  }
}
