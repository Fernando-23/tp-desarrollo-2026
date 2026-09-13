import { ProyectoService } from '../../services/ProyectoService'
import { DomainError } from '../../domain/errors/DomainError'
import { Colectivo } from '../../domain/Colectivo'
import {TipoColectivo} from '../../domain/TipoColectivo'
import { NotFoundError } from '../../domain/errors/NotFoundError'
import {describe,jest, test, expect} from '@jest/globals'

describe('ProyectoService',() =>{
    
    describe('crearProyecto',() =>{
        test('Se carga un proyecto correctamente',async () => {
             // ------------- arrange
            const colectivoFalso = new Colectivo({
                nombre: 'Colectivo de prueba',
                descripcion: 'Una descripción',
                tipo: new TipoColectivo({ nombre: 'FUNDACION' }),
            });

            const habilidadFalsa = { codigo: 'react', nombre: 'Desarrollo Web React' };

            const mockProyectoRepo = {
                save: jest.fn(async (proyecto) => proyecto),
            };
            
            const mockColectivoService = {
            obtenerColectivoPorId: jest.fn().mockResolvedValue(colectivoFalso),
            };
            const mockHabilidadService = {
                buscarPorCodigo: jest.fn().mockResolvedValue(habilidadFalsa),
            };
            const proyectoService = new ProyectoService(mockProyectoRepo,mockColectivoService,mockHabilidadService);

            const datos = {
                titulo: 'Proyecto prueba',
                descripcion: 'Una descripción',
                unidadCompromiso: 'HORAS_TOTALES',
                cantidadHoras: 10,
                modalidadesColaboracion: ['GRATUITA'],
                colectivoId: colectivoFalso.id,
                habilidadesRequeridas: ['react'],
            };

            // ------------- act
            const proyecto = await proyectoService.crearProyecto(datos);

            // ------------- assert
            expect(mockColectivoService.obtenerColectivoPorId).toHaveBeenCalledWith(colectivoFalso.id);
            expect(mockHabilidadService.buscarPorCodigo).toHaveBeenCalledWith('react');
            expect(proyecto.titulo).toBe('Proyecto prueba');
            expect(proyecto.estado).toBe('PUBLICADO');
            expect(proyecto.colectivo).toEqual(colectivoFalso);
            expect(proyecto.habilidadesRequeridas).toEqual([habilidadFalsa]);
            expect(mockProyectoRepo.save).toHaveBeenCalledTimes(1);
        })

        test('Se lanza NotFoundError si el colectivo no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = { 
                save: jest.fn() 
            };

            const mockColectivoService = {
                obtenerColectivoPorId: jest.fn().mockResolvedValue(null),
            };

            const mockHabilidadService = { 
                buscarPorCodigo: jest.fn() 
            };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            const datosInvalidos = {
                titulo: 'Proyecto prueba',
                descripcion: 'Una descripción',
                unidadCompromiso: 'HORAS_TOTALES',
                cantidadHoras: 10,
                modalidadesColaboracion: ['GRATUITA'],
                colectivoId: 'no-existe',
                habilidadesRequeridas: [],
            };

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosInvalidos)
            ).rejects.toThrow(NotFoundError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza error si una habilidad no existe o no esta precargada', async () => {
        // ------------- arrange
        const colectivoFalso = new Colectivo( {
            id: 'aaaa',
            nombre: 'Colectivo de prueba',
            descripcion: 'Una descripción',
            tipo: new TipoColectivo({ nombre: 'FUNDACION' }),} );
        const mockProyectoRepo = { save: jest.fn() };
        const mockColectivoService = {
            obtenerColectivoPorId: jest.fn().mockResolvedValue(colectivoFalso),
        };
        const mockHabilidadService = {
            buscarPorCodigo: jest.fn().mockResolvedValue(null),
        };

        const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

        const datos = {
            titulo: 'Proyecto prueba',
            descripcion: 'Una descripción',
            unidadCompromiso: 'HORAS_TOTALES',
            cantidadHoras: 10,
            modalidadesColaboracion: ['GRATUITA'],
            colectivoId: 'aaaa',
            habilidadesRequeridas: ['codigo-inexistente'],
        };

        // ------------- act y assert
        await expect(
            proyectoService.crearProyecto(datos)
        ).rejects.toThrow('no es valida o no esta precargada');

        expect(mockProyectoRepo.save).not.toHaveBeenCalled();
    });

    test('Se lanza DomainError si faltan datos obligatorios', async () => {
        // ------------- arrange
        const colectivoFalso = new Colectivo( {id: 'jeje',
            nombre: 'Colectivo de prueba',
            descripcion: 'Una descripción',
            tipo: new TipoColectivo({ nombre: 'FUNDACION' }),
        })
        const mockProyectoRepo = { save: jest.fn() };
        const mockColectivoService = {
            obtenerColectivoPorId: jest.fn().mockResolvedValue(colectivoFalso),
        };
        const mockHabilidadService = { buscarPorCodigo: jest.fn() };

        const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

        const datosInvalidos = {
            descripcion: 'Una descripción',
            unidadCompromiso: 'HORAS_TOTALES',
            cantidadHoras: 10,
            modalidadesColaboracion: ['GRATUITA'],
            colectivoId: 'jeje',
            habilidadesRequeridas: [],
        };

        // ------------- act y assert
        await expect(
            proyectoService.crearProyecto(datosInvalidos)
        ).rejects.toThrow(DomainError);

        expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

    })

    describe('cerrarProyecto',()=>{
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

    describe('obtenerProyectoPorId',()=>{
        test('Se devuelve el proyecto cuando existe', async () => {
            // ------------- arrange
            const proyectoTest = { 
                id: '1', 
                titulo: 'Proyecto de prueba' };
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

    describe('obtenerTodosLosProyectos',()=>{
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