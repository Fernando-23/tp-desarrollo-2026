import { PerfilMapper } from "../mappers/PerfilMapper.js";
import { perfilSchema, actualizarPerfilSchema } from "../schemas/PerfilSchema.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class PerfilController {
  constructor(perfilService) {
    this.perfilService = perfilService;
  }

  obtenerPorId = async (req, res) => {
    const perfil = await this.perfilService.obtenerPerfilPorId({
      proyectoId: req.params.proyectoId, id: req.params.perfilId,
    });
    res.status(200).json(PerfilMapper.toDto(perfil));
  };

  obtenerTodos = async (req, res) => {
    const perfiles = await this.perfilService.obtenerTodosPorProyecto({ proyectoId: req.params.proyectoId });
    res.status(200).json(PerfilMapper.toDtoList(perfiles));
  };

  crear = async (req, res) => {
    const validacion = perfilSchema.safeParse(req.body);
    if (!validacion.success) throw new ValidationError(validacion.error.issues);

    const perfil = await this.perfilService.crearPerfil({ ...validacion.data, proyectoId: req.params.proyectoId });
    res.location(`${req.baseUrl}/${perfil.id}`);
    res.status(201).json(PerfilMapper.toDto(perfil));
  };

  actualizar = async (req, res) => {
    const validacion = actualizarPerfilSchema.safeParse(req.body);
    if (!validacion.success) throw new ValidationError(validacion.error.issues);

    const perfil = await this.perfilService.actualizarPerfil({
      proyectoId: req.params.proyectoId, id: req.params.perfilId, datos: validacion.data,
    });
    res.status(200).json(PerfilMapper.toDto(perfil));
  };

  eliminar = async (req, res) => {
    await this.perfilService.eliminarPerfil({ proyectoId: req.params.proyectoId, id: req.params.perfilId });
    res.status(204).send();
  };
}
