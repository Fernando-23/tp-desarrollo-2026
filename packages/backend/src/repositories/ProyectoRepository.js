export class ProyectoRepository {
    constructor() {
        this.proyectosDb = [];
    }

    async save(proyecto) {
        this.proyectosDb.push(proyecto);
        return proyecto;
    }

    async findById(id) {
        return this.proyectosDb.find(p => p.id === id);
    }
}