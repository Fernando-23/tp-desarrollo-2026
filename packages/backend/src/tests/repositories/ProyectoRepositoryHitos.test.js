import { beforeEach, describe, expect, test } from '@jest/globals';
import { serialize, deserialize } from 'node:v8';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { ProyectoModel } from '../../models/ProyectoModel.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Hito } from '../../domain/Hito.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';

const copiar = dato => deserialize(serialize(dato));

describe('ProyectoRepository: ciclo de vida de hitos embebidos', () => {
    let documentos, model, colectivo, proyecto, repositorio;

    const crearRepositorio = () => new ProyectoRepository(
        { findById: async () => colectivo },
        { buscarPorCodigo: async () => null },
        model,
    );

    beforeEach(() => {
        documentos = new Map();
        model = {
            updateOne: async ({ _id }, { $set }) => {
                const doc = new ProyectoModel({ _id, ...$set });
                await doc.validate();
                documentos.set(_id, copiar(doc.toObject()));
            },
            findById: id => ({ lean: async () => copiar(documentos.get(id) ?? null) }),
            find: () => ({ lean: async () => copiar([...documentos.values()]) }),
        };
        colectivo = new Colectivo({
            nombre: 'Colectivo', descripcion: 'Prueba de hitos', tipo: new TipoColectivo({ nombre: 'ong' }),
        });
        proyecto = new Proyecto({
            titulo: 'Proyecto', descripcion: 'Proyecto con hitos', colectivo,
            fechaLimite: new Date(Date.now() + 86400000),
            enlaceSistemaEnFuncionamiento: 'https://example.com',
            enlaceCodigoFuente: 'https://github.com/example/proyecto',
        });
        repositorio = crearRepositorio();
    });

    test('recupera hitos con sus métodos, identidad, fechas y vínculo al proyecto reconstruido', async () => {
        const hito = new Hito({
            fecha: new Date('2026-01-15'), porcentajeConcrecion: 25,
            descripcion: 'Primera entrega', proyecto,
        });
        proyecto.agregarHito(hito);
        await repositorio.save(proyecto);

        const recuperado = await crearRepositorio().findById(proyecto.id);
        expect(recuperado.hitos).toHaveLength(1);
        const [recuperadoHito] = recuperado.hitos;
        expect(recuperadoHito).toBeInstanceOf(Hito);
        expect(recuperadoHito.id).toBe(hito.id);
        expect(recuperadoHito.fecha).toEqual(hito.fecha);
        expect(recuperadoHito.porcentajeConcrecion).toBe(25);
        expect(recuperadoHito.descripcion).toBe('Primera entrega');
        expect(recuperadoHito.proyecto).toBe(recuperado);
        expect(documentos.get(proyecto.id).hitos[0]).not.toHaveProperty('proyecto');
    });

    test('persiste cambios de un hito sin modificar otro y conserva los hitos al cerrar el proyecto', async () => {
        proyecto.agregarHito(new Hito({ descripcion: 'Primero', proyecto }));
        proyecto.agregarHito(new Hito({ descripcion: 'Segundo', proyecto }));
        await repositorio.save(proyecto);
        const recuperado = await repositorio.findById(proyecto.id);
        const [primero, segundo] = recuperado.hitos;
        primero.actualizarDescripcion('Primera entrega completa');
        primero.actualizarPorcentaje(100);
        primero.actualizarFecha(new Date('2026-02-10'));
        recuperado.cerrar();
        await repositorio.save(recuperado);

        const actualizado = await crearRepositorio().findById(proyecto.id);
        expect(actualizado.estaCerrado()).toBe(true);
        expect(actualizado.fechaCierre).toEqual(recuperado.fechaCierre);
        expect(actualizado.fechaAlta).toEqual(proyecto.fechaAlta);
        expect(actualizado.hitos[0]).toMatchObject({
            id: primero.id, descripcion: 'Primera entrega completa',
            porcentajeConcrecion: 100, fecha: new Date('2026-02-10'),
        });
        expect(actualizado.hitos[1]).toMatchObject({
            id: segundo.id, descripcion: segundo.descripcion,
            porcentajeConcrecion: segundo.porcentajeConcrecion, fecha: segundo.fecha,
        });
    });

    test('recupera proyectos antiguos sin el campo hitos y permite guardarles el primero', async () => {
        await repositorio.save(proyecto);
        delete documentos.get(proyecto.id).hitos;
        const antiguo = await repositorio.findById(proyecto.id);
        expect(antiguo.hitos).toEqual([]);
        antiguo.agregarHito(new Hito({ descripcion: 'Nuevo hito', proyecto: antiguo }));
        await repositorio.save(antiguo);
        expect((await repositorio.findById(proyecto.id)).hitos).toHaveLength(1);
    });

    test('reconstruye hitos de proyectos vencidos en los listados sin repetir validaciones de alta', async () => {
        proyecto.agregarHito(new Hito({ descripcion: 'Entrega inicial', proyecto }));
        await repositorio.save(proyecto);
        documentos.get(proyecto.id).fechaLimite = new Date('2020-01-01');
        const [recuperado] = await repositorio.findAll();
        expect(recuperado.fechaLimite).toEqual(new Date('2020-01-01'));
        expect(recuperado.hitos[0].id).toBe(proyecto.hitos[0].id);
        expect(recuperado.hitos[0].proyecto).toBe(recuperado);
    });
});
