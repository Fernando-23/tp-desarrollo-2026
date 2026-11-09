import { describe, expect, test } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';

// Documentos guardados antes de que existieran la búsqueda y los enlaces (como los que hay en Atlas).
describe('ProyectoRepository: proyectos guardados con un esquema anterior', () => {
    const colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
    const id = randomUUID();
    const docViejo = {
        _id: id, titulo: 'Proyecto viejo', descripcion: 'Creado antes de la búsqueda', colectivoId: colectivo.id,
        estado: 'PUBLICADO', fechaAlta: new Date('2026-05-01'), fechaLimite: new Date('2030-01-01'), perfiles: [],
    };
    const repositorio = new ProyectoRepository(
        { findById: async () => colectivo },
        { buscarPorCodigo: async () => null },
        { findById: () => ({ lean: async () => ({ ...docViejo }) }), find: () => ({ lean: async () => [{ ...docViejo }] }) },
    );

    test('se leen con búsqueda abierta, sin vencimiento y sin enlaces', async () => {
        const proyecto = await repositorio.findById(id);
        expect(proyecto.busquedaAbierta).toBe(true);
        expect(proyecto.busquedaAbiertaHasta).toBeNull();
        expect(proyecto.enlaceSistemaEnFuncionamiento).toBeNull();
        expect(proyecto.enlaceCodigoFuente).toBeNull();
    });

    test('no rompen el listado', async () => {
        await expect(repositorio.findAll()).resolves.toHaveLength(1);
    });
});
