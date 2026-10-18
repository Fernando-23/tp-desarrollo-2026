export class PerfilDTO{
  constructor(perfil) {
    this.id = perfil.id;
    this.nombre = perfil.nombre;
    this.descripcion = perfil.descripcion;
    this.unidadCompromiso = perfil.unidadCompromiso;
    this.cantidadHoras = perfil.cantidadHoras;
    this.modalidadesColaboracion = perfil.modalidadesColaboracion;
    this.proyecto = perfil.proyecto?.titulo || perfil.proyecto?.id;
    this.habilidadesRequeridas = perfil.habilidadesRequeridas?.map(r => r.titulo || r) || [];
    this.habilidadesOpcionales = perfil.habilidadesOpcionales?.map(o => o.titulo || o) || [];
  }
}