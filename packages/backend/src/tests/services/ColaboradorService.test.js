// tests/services/ColaboradorService.test.js
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { DatosIdentificacionRequeridosError } from '../../domain/errors/DatosIdentificacionRequeridosError.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { HabilidadService } from '../../services/HabilidadService.js';
import { crearColaboradorRepository } from '../helpers/crearColaboradorRepository.js';
import { describe, jest, test, expect } from '@jest/globals';

describe('ColaboradorService', () => {

    describe('crearColaborador', () => {
        test('Se crea un colaborador valido con nombre de fantasia', async () => {
            // ------------- arrange
            const mockColaboradorRepo = {
                save: jest.fn(async (colaborador) => colaborador),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            const datos = { 
                nombreFantasia: 'dds'
            };

            // ------------- act
            const colaborador = await colaboradorService.crearColaborador(datos);

            // ------------- assert
            expect(colaborador.nombreFantasia).toBe('dds');
            expect(mockColaboradorRepo.save).toHaveBeenCalledTimes(1);
        });

        test('Se crea un colaborador valido con nombre y apellido completos', async () => {
            // ------------- arrange
            const mockColaboradorRepo = {
                save: jest.fn(async (colaborador) => colaborador),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            const datos = { 
                nombre: 'Juan', 
                apellido: 'Perez' };

            // ------------- act
            const colaborador = await colaboradorService.crearColaborador(datos);

            // ------------- assert
            expect(colaborador.nombre).toBe('Juan');
            expect(colaborador.apellido).toBe('Perez');
            expect(mockColaboradorRepo.save).toHaveBeenCalledTimes(1);
        });

        test('Se lanza DatosIdentificacionRequeridosError si no hay forma de identificarlo', async () => {
            // ------------- arrange
            const mockColaboradorRepo = { 
                save: jest.fn() 
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            const datosSinIdentificacion = {
                presentacion: 'Alguien sin nombre ni cuenta',
            };

            // ------------- act y assert
            await expect(
                colaboradorService.crearColaborador(datosSinIdentificacion)
            ).rejects.toThrow(DatosIdentificacionRequeridosError);

            expect(mockColaboradorRepo.save).not.toHaveBeenCalled();
        });

        test('Se crea un colaborador con habilidades, resolviendo cada codigo', async () => {
            // ------------- arrange
            const habilidadFalsa = new Habilidad({ codigo: 'desarrollador', titulo: 'Desarrollador', descripcion: 'Desarrollo de software' });

            const mockColaboradorRepo = {
                save: jest.fn(async (colaborador) => colaborador),
            };
            const mockHabilidadService = {
                buscarPorCodigo: jest.fn().mockResolvedValue(habilidadFalsa),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, mockHabilidadService);

            const datos = {
                nombreFantasia: 'DevCoder',
                habilidades: ['desarrollador'],
            };

            // ------------- act
            const colaborador = await colaboradorService.crearColaborador(datos);

            // ------------- assert
            expect(mockHabilidadService.buscarPorCodigo).toHaveBeenCalledWith('desarrollador');
            expect(colaborador.habilidades).toEqual([habilidadFalsa]);
            expect(mockColaboradorRepo.save).toHaveBeenCalledTimes(1);
        });

        test('propaga NotFoundError si una habilidad no existe', async () => {
            const datos = { nombreFantasia: 'dds', habilidades: ['INVALIDA'] };

            // ------------- arrange
            const mockColaboradorRepo = { save: jest.fn() };
            const mockHabilidadService = {
                buscarPorCodigo: jest.fn().mockRejectedValue(new NotFoundError('Habilidad no encontrada')),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, mockHabilidadService);

            await expect(
                colaboradorService.crearColaborador(datos)
            ).rejects.toThrow(NotFoundError);

            expect(mockColaboradorRepo.save).not.toHaveBeenCalled();
        });

        test('elimina códigos de habilidad repetidos', async () => {
            const habilidadReact = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'UI con React' });
            const mockColaboradorRepo = { save: jest.fn(async (c) => c) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn().mockResolvedValue(habilidadReact) };
            const service = new ColaboradorService(mockColaboradorRepo, mockHabilidadService);

            const colaborador = await service.crearColaborador({
                nombreFantasia: 'dds',
                habilidades: ['react', 'react'],
            });

            expect(mockHabilidadService.buscarPorCodigo).toHaveBeenCalledTimes(1);
            expect(colaborador.habilidades).toHaveLength(1);
        });

    });

    describe('obtenerColaboradorPorId', () => {
        test('Se devuelve el colaborador cuando existe', async () => {
            // ------------- arrange
            const colaboradorFalso = { 
                id: 1, 
                nombreFantasia: 'dds' 
            };

            const mockColaboradorRepo = {
                findById: jest.fn().mockResolvedValue(colaboradorFalso),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            // ------------- act
            const resultado = await colaboradorService.obtenerColaboradorPorId(1);

            // ------------- assert
            expect(mockColaboradorRepo.findById).toHaveBeenCalledWith(1);
            expect(resultado).toEqual(colaboradorFalso);
        });

        test('Se lanza NotFoundError si no existe', async () => {
            // ------------- arrange
            const mockColaboradorRepo = {
                findById: jest.fn().mockResolvedValue(undefined),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            // ------------- act y assert
            await expect(
                colaboradorService.obtenerColaboradorPorId(1)
            ).rejects.toThrow(NotFoundError);
        });
    });

    describe('obtenerTodosLosColaboradores', () => {
        test('Se devuelve la lista completa', async () => {
            // ------------- arrange
            const colaboradoresFalsos = [{ id: 1 }, { id: 2 }];
            const mockColaboradorRepo = {
                findAll: jest.fn().mockResolvedValue(colaboradoresFalsos),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            // ------------- act
            const resultado = await colaboradorService.obtenerTodosLosColaboradores();

            // ------------- assert
            expect(resultado).toEqual(colaboradoresFalsos);
        });
    });

    describe('actualización de datos y aceptación con modelo de almacenamiento simulado', () => {
        const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const node = new Habilidad({ codigo: 'node.js', titulo: 'Node.js', descripcion: 'Backend' });
        const habilidadRepository = { buscarPorCodigo: async codigo => [react, node].find(h => h.codigo === codigo) ?? null };

        test('persiste reemplazo y eliminación completa, deduplica códigos y conserva cuentas/contactos', async () => {
            const repository = crearColaboradorRepository(habilidadRepository);
            const habilidades = new HabilidadService(habilidadRepository);
            const service = new ColaboradorService(repository, habilidades);
            const persona = await service.crearColaborador({ nombreFantasia: 'Ana', habilidades: ['react'],
                cuentas: [{ tipo: 'GITHUB', nombreUsuario: 'ana' }], mediosDeContacto: [{ tipo: 'EMAIL', valor: 'ana@example.com' }] });
            const resolve = jest.spyOn(habilidades, 'buscarPorCodigo');
            await service.actualizarColaborador(persona.id, { habilidades: ['node.js', 'node.js'], presentacion: 'Backend' });
            const guardada = await repository.findById(persona.id);
            expect(guardada.habilidades.map(h => h.codigo)).toEqual(['node.js']);
            expect(resolve).toHaveBeenCalledTimes(1);
            expect(guardada.cuentas).toEqual(persona.cuentas);
            expect(guardada.mediosDeContacto).toEqual(persona.mediosDeContacto);
            await service.actualizarColaborador(persona.id, { apellido: 'Pérez' });
            expect((await repository.findById(persona.id)).habilidades.map(h => h.codigo)).toEqual(['node.js']);
            await service.actualizarColaborador(persona.id, { habilidades: [] });
            expect((await repository.findById(persona.id)).habilidades).toEqual([]);
        });

        test.each(['inexistente', 'identificación inválida'])('un fallo de %s no modifica habilidades ni otros campos', async caso => {
            const repository = crearColaboradorRepository(habilidadRepository);
            const service = new ColaboradorService(repository, new HabilidadService(habilidadRepository));
            const persona = await service.crearColaborador({ nombreFantasia: 'Ana', habilidades: ['react'] });
            const save = jest.spyOn(repository, 'save');
            await expect(service.actualizarColaborador(persona.id, {
                nombreFantasia: caso === 'inexistente' ? 'Nuevo' : '',
                habilidades: [caso === 'inexistente' ? 'no-existe' : 'node.js'], aceptaMensajeriaInterna: true,
            })).rejects.toThrow();
            expect(save).not.toHaveBeenCalled();
            expect(await repository.findById(persona.id)).toMatchObject({ nombreFantasia: 'Ana', aceptaMensajeriaInterna: false, habilidades: [react] });
        });

        test('permite actualizar datos y aceptación juntos o por separado sin modificar medios', async () => {
            const repository = crearColaboradorRepository();
            const service = new ColaboradorService(repository, {});
            const persona = await service.crearColaborador({
                nombre: 'Ana', apellido: 'Pérez',
                mediosDeContacto: [{ tipo: 'EMAIL', valor: 'ana@example.com' }],
            });
            const mediosOriginales = persona.mediosDeContacto;

            await service.actualizarColaborador(persona.id, {
                nombre: 'Anita', presentacion: 'Backend', aceptaMensajeriaInterna: true,
            });
            await service.actualizarColaborador(persona.id, { aceptaMensajeriaInterna: false });
            await service.actualizarColaborador(persona.id, { apellido: 'García' });

            const guardada = await repository.findById(persona.id);
            expect(guardada.nombre).toBe('Anita');
            expect(guardada.apellido).toBe('García');
            expect(guardada.presentacion).toBe('Backend');
            expect(guardada.aceptaMensajeriaInterna).toBe(false);
            expect(guardada.mediosDeContacto).toEqual(mediosOriginales);
        });

        test('una actualización inválida no deja cambios en datos ni aceptación almacenados', async () => {
            const repository = crearColaboradorRepository();
            const service = new ColaboradorService(repository, {});
            const persona = await service.crearColaborador({ nombreFantasia: 'Ana', presentacion: 'Original' });

            await expect(service.actualizarColaborador(persona.id, {
                nombreFantasia: '', presentacion: 'Nueva', aceptaMensajeriaInterna: true,
            })).rejects.toThrow('La persona colaboradora no puede quedarse sin datos de identificación.');

            const guardada = await repository.findById(persona.id);
            expect(guardada.nombreFantasia).toBe('Ana');
            expect(guardada.presentacion).toBe('Original');
            expect(guardada.aceptaMensajeriaInterna).toBe(false);
        });
    });

    describe('gestión de cuentas (agregar y eliminar)', () => {
        test('agrega una cuenta correctamente a un colaborador existente', async () => {
            // ------------- arrange
            const colaboradorFalso = { 
                id: 1, 
                nombreFantasia: 'dds',
                cuentas: [],
                agregarCuenta: jest.fn(function(cuenta) { this.cuentas.push(cuenta); })
            };

            const mockColaboradorRepo = {
                findById: jest.fn().mockResolvedValue(colaboradorFalso),
                save: jest.fn(async (c) => c)
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});
            const nuevaCuenta = { tipo: 'GITHUB', nombreUsuario: 'testuser' };

            // ------------- act
            const resultado = await colaboradorService.agregarCuenta(1, nuevaCuenta);

            // ------------- assert
            expect(mockColaboradorRepo.findById).toHaveBeenCalledWith(1);
            expect(colaboradorFalso.agregarCuenta).toHaveBeenCalledWith(nuevaCuenta);
            expect(mockColaboradorRepo.save).toHaveBeenCalledWith(colaboradorFalso);
            expect(resultado.cuentas).toContainEqual(nuevaCuenta);
        });

        test('elimina una cuenta correctamente de un colaborador existente', async () => {
            // ------------- arrange
            const cuentaExistente = { tipo: 'GITHUB', nombreUsuario: 'testuser' };
            const colaboradorFalso = { 
                id: 1, 
                nombreFantasia: 'dds',
                cuentas: [cuentaExistente],
                eliminarCuenta: jest.fn(function(nombre) { 
                    this.cuentas = this.cuentas.filter(c => c.nombreUsuario !== nombre); 
                })
            };

            const mockColaboradorRepo = {
                findById: jest.fn().mockResolvedValue(colaboradorFalso),
                save: jest.fn(async (c) => c)
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {});

            // ------------- act
            const resultado = await colaboradorService.eliminarCuenta(1, 'testuser', 'GITHUB');

            // ------------- assert
            expect(mockColaboradorRepo.findById).toHaveBeenCalledWith(1);
            expect(colaboradorFalso.eliminarCuenta).toHaveBeenCalledWith('testuser', 'GITHUB');
            expect(mockColaboradorRepo.save).toHaveBeenCalledWith(colaboradorFalso);
            expect(resultado.cuentas).toHaveLength(0);
        });
    });

    test('busca personas con alguna habilidad requerida', async () => {
        const personas = [{ id: 'persona-parcial' }];
        const repo = { findConAlgunaHabilidad: jest.fn().mockResolvedValue(personas) };
        const service = new ColaboradorService(repo);
        expect(await service.buscarConAlgunaHabilidad(['react', 'javascript'])).toEqual(personas);
        expect(repo.findConAlgunaHabilidad).toHaveBeenCalledWith(['react', 'javascript']);
    });

    describe('buscarConTodasLasHabilidades', () => {
        test('delega en el repositorio con los códigos', async () => {
            const compatibles = [{ id: 1 }];
            const mockColaboradorRepo = {
                findConTodasLasHabilidades: jest.fn().mockResolvedValue(compatibles),
            };
            const service = new ColaboradorService(mockColaboradorRepo, {});

            const resultado = await service.buscarConTodasLasHabilidades(['react', 'javascript']);

            expect(mockColaboradorRepo.findConTodasLasHabilidades).toHaveBeenCalledWith(['react', 'javascript']);
            expect(resultado).toEqual(compatibles);
        });
    });

});
