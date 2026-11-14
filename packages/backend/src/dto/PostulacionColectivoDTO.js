import { PostulacionDTO } from "./PostulacionDTO.js";
import { MedioDeContactoDTO } from "./MedioDeContactoDTO.js";

export class PostulacionColectivoDTO extends PostulacionDTO {
    constructor(postulacion) {
        super(postulacion);
        const comparteDatos = postulacion.habilitaCompartirDatos();
        const persona = postulacion.personaColaboradora;
        this.resumenEvaluacion = {
            habilidades: persona.habilidades.map(habilidad => ({ codigo: habilidad.codigo, titulo: habilidad.titulo })),
        };
        if (!comparteDatos) {
            this.resumenEvaluacion.nombreFantasia = persona.nombreFantasia ?? null;
            this.resumenEvaluacion.presentacion = persona.presentacion ?? null;
        }
        this.personaId = comparteDatos ? persona.id : null;
        this.personaColaboradora = comparteDatos ? {
            id: persona.id,
            nombreFantasia: persona.nombreFantasia,
            nombre: persona.nombre,
            apellido: persona.apellido,
            pronombres: [...persona.pronombres],
            presentacion: persona.presentacion,
            aceptaMensajeriaInterna: persona.aceptaMensajeriaInterna,
            cuentas: persona.cuentas.map(cuenta => ({ nombreUsuario: cuenta.nombreUsuario, tipo: cuenta.tipo })),
            habilidades: persona.habilidades.map(habilidad => ({ titulo: habilidad.titulo, codigo: habilidad.codigo, descripcion: habilidad.descripcion })),
            mediosDeContacto: persona.mediosDeContacto.map(medio => new MedioDeContactoDTO(medio)),
        } : null;
    }
}
