const mapearHabilidad = (habilidad) => habilidad.codigo;

export class ProyectoDTO {
    constructor(proyecto) {
        this.id = proyecto.id;
        this.titulo = proyecto.titulo;
        this.descripcion = proyecto.descripcion;
        this.estado = proyecto.estado;
        this.fechaAlta = proyecto.fechaAlta;
        this.fechaLimite = proyecto.fechaLimite;
        this.fechaCierre = proyecto.fechaCierre;
        this.busquedaAbierta = proyecto.busquedaAbierta;
        this.busquedaAbiertaHasta = proyecto.busquedaAbiertaHasta;
        this.enlaceSistemaEnFuncionamiento = proyecto.enlaceSistemaEnFuncionamiento;
        this.enlaceCodigoFuente = proyecto.enlaceCodigoFuente;

        this.colectivo = proyecto.colectivo?.nombre || proyecto.colectivo?.id;

        this.perfiles = proyecto.perfiles?.map((perfil) => ({
            id: perfil.id,
            nombre: perfil.nombre,
            descripcion: perfil.descripcion,
            unidadCompromiso: perfil.unidadCompromiso,
            cantidadHoras: perfil.cantidadHoras,
            limiteColaboraciones: perfil.limiteColaboraciones,
            modalidadesColaboracion: perfil.modalidadesColaboracion,
            habilidadesRequeridas: perfil.habilidadesRequeridas.map(mapearHabilidad),
            habilidadesOpcionales: perfil.habilidadesOpcionales.map(mapearHabilidad),
        })) ?? [];

        this.colaboraciones = proyecto.colaboraciones?.map(c => ({
            id: c.id,
            fechaInscripcion: c.fechaInscripcion,
            esAnonima: c.esAnonima,
            personaId: c.esAnonima ? null : (c.personaColaboradora?.id ?? c.personaColaboradora)
        })) || [];
    }
}
