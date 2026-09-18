const NOMBRES_INICIALES = [
    "buenos-aires", "caba", "catamarca", "chaco", "chubut", "cordoba",
    "corrientes", "entre-rios", "formosa", "jujuy", "la-pampa", "la-rioja",
    "mendoza", "misiones", "neuquen", "rio-negro", "salta", "san-juan",
    "san-luis", "santa-cruz", "santa-fe", "santiago-del-estero",
    "tierra-del-fuego", "tucuman",];
//para probar nomas, en un futuro cuando conectemos con db vuela


export class ProvinciaRepository{
    constructor(){
        this.provincias = NOMBRES_INICIALES;
    }

    async save(provincia) {
        const index = this.provincias.findIndex(p => p.nombre === provincia.nombre); 
        if (index >= 0) {
            //esto se supone q no deberia pasar, pero bueeeno
            this.provincias[index] = provincia;
        } else {
            this.provincias.push(provincia);
        }
        return provincia;
    }

    async findByNombre(nombre) {
        return this.provincias.find(p => p.nombre === nombre);
    }
}