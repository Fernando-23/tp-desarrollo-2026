import { PostulacionMapper } from "../mappers/PostulacionMapper.js";

export class PerfilDTO{
  constructor(perfil) {
    this.id = perfil.id;
    this.nombre = perfil.nombre;
    this.busquedaAbierta = perfil.busquedaAbierta;
    this.descripcion = perfil.descripcion;
    this.unidadCompromiso = perfil.unidadCompromiso;
    this.cantidadHoras = perfil.cantidadHoras;
    this.limiteColaboraciones = perfil.limiteColaboraciones;
    this.cuposDisponibles = perfil.obtenerCuposDisponibles();
    this.modalidadesColaboracion = perfil.modalidadesColaboracion;
    this.proyectoId = perfil.proyecto.id;
    this.habilidadesRequeridas = perfil.habilidadesRequeridas.map(r => r.codigo);
    this.habilidadesOpcionales = perfil.habilidadesOpcionales.map(o => o.codigo);
    this.postulacionesAceptadas = PostulacionMapper.toDtoListAceptadas(perfil.postulaciones);
  }
}
