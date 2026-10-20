import { PerfilDTO } from "../dto/PerfilDTO.js";

export class PerfilMapper {
  static toDto(perfil) {
    if (!perfil) return null;
    return new PerfilDTO(perfil);
  }

  static toDtoList(perfiles) {
    if (!perfiles) return [];
    return perfiles.map(perfil => this.toDto(perfil));
  }
}
