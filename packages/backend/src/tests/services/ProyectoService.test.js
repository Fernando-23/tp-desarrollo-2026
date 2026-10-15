import { ProyectoService } from '../../services/ProyectoService'
import { DomainError } from '../../domain/errors/DomainError'
import { Colectivo } from '../../domain/Colectivo'
import { TipoColectivo } from '../../domain/TipoColectivo'
import { NotFoundError } from '../../domain/errors/NotFoundError'
import { describe, jest, test, expect } from '@jest/globals'

import { Habilidad } from '../../domain/Habilidad'

const fechaLimiteValida = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 días a futuro

const crearColectivo = (id) => new Colectivo({
    id,
    nombre: 'Colectivo de prueba',
    descripcion: 'Una descripción',
    tipo: new TipoColectivo({ nombre: 'FUNDACION' }),
});

const datosValidos = (colectivoId, overrides = {}) => ({
    titulo: 'Proyecto prueba',
    descripcion: 'Una descripción',
    colectivoId,
    fechaLimite: fechaLimiteValida(),
    enlaceSistemaEnFuncionamiento: 'https://app-prueba.org',
    enlaceCodigoFuente: 'https://github.com/org/app-prueba',
    perfiles: [{
        nombre: 'Tester',
        descripcion: 'Tests end-to-end',
        unidadCompromiso: 'HORAS_MENSUALES',
        cantidadHoras: 5,
        modalidadesColaboracion: ['GRATUITA'],
        habilidadesRequeridas: ['react'],
    }],
    ...overrides,
});

describe('ProyectoService', () => {

    describe('crearProyecto', () => {
        test('Se carga un proyecto con sus perfiles correctamente', async () => {
            // ------------- arrange
            const colectivoFalso = crearColectivo('col-1');
            const habilidadReact = new Habilidad({ codigo: 'react', titulo: 'Desarrollo Web React',descripcion: 'Desarrollo de interfaces con React', });

            const mockProyectoRepo = { save: jest.fn(async (proyecto) => proyecto) };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(colectivoFalso) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn().mockResolvedValue(habilidadReact) };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);
            const datos = datosValidos('col-1');

            // ------------- act
            const proyecto = await proyectoService.crearProyecto(datos);

            // ------------- assert
            expect(mockColectivoService.obtenerColectivoPorId).toHaveBeenCalledWith('col-1');
            expect(mockHabilidadService.buscarPorCodigo).toHaveBeenCalledWith('react');
            expect(proyecto.titulo).toBe('Proyecto prueba');
            expect(proyecto.estado).toBe('PUBLICADO');
            expect(proyecto.colectivo).toBe(colectivoFalso);
            expect(proyecto.fechaLimite).toEqual(datos.fechaLimite);

            expect(proyecto.perfiles).toHaveLength(1);
            const [perfil] = proyecto.perfiles;
            expect(perfil.nombre).toBe('Tester');
            expect(perfil.habilidadesRequeridas).toEqual([habilidadReact]);
            expect(perfil.habilidadesOpcionales).toEqual([]);
            expect(perfil.proyecto).toBe(proyecto);

            expect(mockProyectoRepo.save).toHaveBeenCalledTimes(1);
        });

        test('Se lanza NotFoundError si el colectivo no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(null) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn() };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosValidos('no-existe'))
            ).rejects.toThrow(NotFoundError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza NotFoundError si una habilidad de un perfil no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(crearColectivo('aaaa')) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn().mockResolvedValue(null) };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            const datos = datosValidos('aaaa');
            datos.perfiles[0].habilidadesRequeridas = ['codigo-inexistente'];

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datos)
            ).rejects.toThrow('Habilidad de codigo codigo-inexistente no encontrada');

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza DomainError si falta el título', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(crearColectivo('jeje')) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn() };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosValidos('jeje', { titulo: undefined }))
            ).rejects.toThrow(DomainError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza DomainError si falta la fecha límite', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(crearColectivo('col-1')) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn() };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosValidos('col-1', { fechaLimite: undefined }))
            ).rejects.toThrow(DomainError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });
    })

    describe('cerrarProyecto', () => {
        test('Se cierra un proyecto existente', async () => {
            // ------------- arrange
            const proyectoTest = {
                id: '1',
                estado: 'PUBLICADO',
                cerrar: jest.fn(function () {
                    this.estado = 'CERRADO';
                }),
            };

            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(proyectoTest),
                save: jest.fn(async (proyecto) => proyecto),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act
            const resultado = await proyectoService.cerrarProyecto('1');

            // ------------- assert
            expect(proyectoTest.cerrar).toHaveBeenCalledTimes(1);
            expect(mockProyectoRepo.save).toHaveBeenCalledWith(proyectoTest);
            expect(resultado.estado).toBe('CERRADO');
        });

        test('Se lanza NotFoundError si el proyecto no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(undefined),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act y assert
            await expect(
                proyectoService.cerrarProyecto('1')
            ).rejects.toThrow(NotFoundError);
        });
    })

    describe('obtenerProyectoPorId', () => {
        test('Se devuelve el proyecto cuando existe', async () => {
            // ------------- arrange
            const proyectoTest = {
                id: '1',
                titulo: 'Proyecto de prueba'
            };
            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(proyectoTest),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act
            const resultado = await proyectoService.obtenerProyectoPorId('1');

            // ------------- assert
            expect(resultado).toEqual(proyectoTest);
        });

        test('Se lanza NotFoundError si no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(undefined),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act y assert
            await expect(
                proyectoService.obtenerProyectoPorId('1')
            ).rejects.toThrow(NotFoundError);
        });
    })

    describe('obtenerTodosLosProyectos', () => {
        test('Se devuelve la lista completa de proyectos', async () => {
            // ------------- arrange
            const proyectosFalsos = [{ id: '1' }, { id: '2' }];
            const mockProyectoRepo = {
                findAll: jest.fn().mockResolvedValue(proyectosFalsos),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act
            const resultado = await proyectoService.obtenerTodosLosProyectos();

            // ------------- assert
            expect(resultado).toEqual(proyectosFalsos);
            expect(mockProyectoRepo.findAll).toHaveBeenCalledTimes(1);
        });
    })
})