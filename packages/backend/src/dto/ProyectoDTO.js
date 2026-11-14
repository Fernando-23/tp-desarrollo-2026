import { PostulacionMapper } from "../mappers/PostulacionMapper.js";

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
        this.colectivoId = proyecto.colectivo?.id;
        this.redesSociales = proyecto.colectivo?.redesSociales ?? [];

        this.perfiles = proyecto.perfiles?.map((perfil) => ({
            id: perfil.id,
            nombre: perfil.nombre,
            busquedaAbierta: perfil.busquedaAbierta,
            descripcion: perfil.descripcion,
            unidadCompromiso: perfil.unidadCompromiso,
            cantidadHoras: perfil.cantidadHoras,
            limiteColaboraciones: perfil.limiteColaboraciones,
            cuposDisponibles: perfil.obtenerCuposDisponibles(),
            modalidadesColaboracion: perfil.modalidadesColaboracion,
            habilidadesRequeridas: perfil.habilidadesRequeridas.map(mapearHabilidad),
            habilidadesOpcionales: perfil.habilidadesOpcionales.map(mapearHabilidad),
            postulacionesAceptadas: PostulacionMapper.toDtoListAceptadas(perfil.postulaciones),
        })) ?? [];
    }
}
