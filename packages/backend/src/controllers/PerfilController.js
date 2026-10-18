import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { DomainError } from "../domain/errors/DomainError.js";
import { PerfilMapper } from "../mappers/PerfilMapper.js";
import { validarePerfilSchema, actualizarPerfilSchema } from "../schemas/PerfilSchema.js";

export class PerfilController {
  constructor(perfilService) {
    this.perfilService = perfilService;
  }

  obtenerPorId = async (req, res) => {
    try {
      const perfil = await this.perfilService.obtenerPerfilPorId({ id: req.params.id });
      res.status(200).json(PerfilMapper.toDto(perfil));
    } catch (error) {
      this.#manejarError(error, res);
    }
  };

  obtenerTodos = async (req, res) => {
    try {
      const perfiles = await this.perfilService.obtenerTodosPorProyecto({ proyectoId: req.query.proyectoId });
      res.status(200).json(PerfilMapper.toDtoList(perfiles));
    } catch (error) {
      this.#manejarError(error, res);
    }
  };

  crear = async (req, res) => {
    const validacion = validarePerfilSchema(req.body);

    if (!validacion.success) {
      return res.status(400).json({ errores: validacion.error.issues });
    }

    try {
      const perfil = await this.perfilService.crearPerfil(validacion.data);
      res.status(201).json(PerfilMapper.toDto(perfil));
    } catch (error) {
      this.#manejarError(error, res);
    }
  };

  actualizar = async (req, res) => {
    const validacion = actualizarPerfilSchema.safeParse(req.body);

    if (!validacion.success) {
      return res.status(400).json({ errores: validacion.error.issues });
    }

    try {
      const perfil = await this.perfilService.actualizarPerfil({ id: req.params.id, datos: validacion.data });
      res.status(200).json(PerfilMapper.toDto(perfil));
    } catch (error) {
      this.#manejarError(error, res);
    }
  };

  eliminar = async (req, res) => {
    try {
      await this.perfilService.eliminarPerfil({ id: req.params.id });
      res.status(204).send();
    } catch (error) {
      this.#manejarError(error, res);
    }
  };

  #manejarError(error, res) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    if (error instanceof DomainError) {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
}
