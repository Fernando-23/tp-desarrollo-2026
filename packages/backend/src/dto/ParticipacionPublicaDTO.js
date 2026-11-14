import { PostulacionDTO } from "./PostulacionDTO.js";

export class ParticipacionPublicaDTO extends PostulacionDTO {
    constructor(postulacion) {
        super(postulacion);
        this.personaPublica = postulacion.esAnonima ? null : {
            id: postulacion.personaColaboradora.id,
            nombreFantasia: postulacion.personaColaboradora.nombreFantasia?.trim() || null,
        };
    }
}
