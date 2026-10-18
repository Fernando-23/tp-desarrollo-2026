export class PerfilRepository {
  constructor() {
    this.perfilesDb = [];
  }

  async save(perfil) {
    const index = this.perfilesDb.findIndex(p => p.id === perfil.id);
    if (index >= 0) {
      this.perfilesDb[index] = perfil;
    } else {
      this.perfilesDb.push(perfil);
    }
    return perfil;
  }

  async findById(id) {
    return this.perfilesDb.find(p => p.id === id);
  }

  async findAll() {
    return this.perfilesDb;
  }

  async findAllByProyectoId(proyectoId) {
    return this.perfilesDb.filter(p => p.proyecto.id === proyectoId);
  }

  async delete(id) {
    const index = this.perfilesDb.findIndex(p => p.id === id);
    if (index === -1) {
      return false;
    }
    this.perfilesDb.splice(index, 1);
    return true;
  }
}
