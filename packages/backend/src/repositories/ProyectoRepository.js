export class ProyectoRepository {
    constructor() {
        this.proyectosDb = [];
    }

    async save(proyecto) {
        const index = this.proyectosDb.findIndex(p => p.id === proyecto.id);
        if (index >= 0) {
            this.proyectosDb[index] = proyecto; // Actualiza si ya existe 
        } else {
            this.proyectosDb.push(proyecto); // Inserta si es nuevo
        }
        return proyecto;
    }

    async findById(id) {
        return this.proyectosDb.find(p => p.id === id);
    }

    async findAll() {
        return this.proyectosDb;
    }
}