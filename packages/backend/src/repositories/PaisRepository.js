const NOMBRES_INICIALES = ["argentina"]

export class PaisRepository{
    constructor(){
        this.paises = NOMBRES_INICIALES;
    }

    async save(pais) {
        const index = this.paises.findIndex(p => p.nombre === pais.nombre); 
        if (index >= 0) {
            this.paises[index] = pais;
        
        } else {
            this.paises.push(pais);
        }
        return pais;
    }

    async findByNombre(nombre) {
        return this.paises.find(p => p.id === nombre);
    }
}