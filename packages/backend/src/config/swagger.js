import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';

export const registry = new OpenAPIRegistry();

export const generarSwagger = () => {
    const generator = new OpenApiGeneratorV3(registry.definitions);
    return generator.generateDocument({
        openapi: '3.0.0',
        info: { title: 'API codigo a Voluntad', version: '1.0.0' },
        tags: [
            { name: 'Auth' },
            { name: 'Proyectos' },
            { name: 'Perfiles de proyecto' },
            { name: 'Hitos' },
            { name: 'Colaboradores' },
            { name: 'Medios de contacto' },
            { name: 'Colectivos' },
            { name: 'Postulaciones' },
            { name: 'Notificaciones' },
            { name: 'Habilidades' },
            { name: 'Health' },
        ],
    });
};
