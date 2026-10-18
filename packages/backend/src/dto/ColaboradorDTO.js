export class ColaboradorDTO {
    constructor(colaborador) {
        this.id = colaborador.id;
        this.nombreFantasia = colaborador.nombreFantasia;
        this.nombre = colaborador.nombre;
        this.apellido = colaborador.apellido;
        this.pronombres = colaborador.pronombres;
        this.presentacion = colaborador.presentacion;
        this.cuentas = colaborador.cuentas; 
        this.habilidades = colaborador.habilidades;
        this.aceptaMensajeriaInterna = colaborador.aceptaMensajeriaInterna;
        
    }
}