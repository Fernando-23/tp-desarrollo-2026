const NOMBRES_INICIALES = [
    "buenos_aires", "caba", "catamarca", "chaco", "chubut", "cordoba",
    "corrientes", "entre_rios", "formosa", "jujuy", "la_pampa", "la_rioja",
    "mendoza", "misiones", "neuquen", "rio_negro", "salta", "san_juan",
    "san_luis", "santa_cruz", "santa_fe", "santiago_del_estero",
    "tierra_del_fuego", "tucuman",];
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