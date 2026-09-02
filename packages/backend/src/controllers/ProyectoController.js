import { z } from 'zod';
import * as proyectoService from '../services/proyectoService.js';

const proyectoSchema = z.object({
  titulo: z.string().min(3),
  descripcion: z.string().min(10),
  unidadCompromiso: z.enum(['HORAS_TOTALES', 'HORAS_SEMANALES', 'HORAS_MENSUALES']),
  cantidadHoras: z.number().int().positive(),
  modalidadesColaboracion: z.array(
    z.enum(['GRATUITA', 'CON_INCENTIVO_ECONOMICO', 'CON_POSIBILIDAD_CONTRATACION'])
  ).min(1),
  colectivo: z.any() // Simplificado temporalmente para evitar instanciar todo un Colectivo en el POST
}).strict();

export const crear = (req, res) => {
  const validacion = proyectoSchema.safeParse(req.body);

  if (!validacion.success) {
    return res.status(400).json({ errores: validacion.error.issues });
  }

  try {
    const proyecto = proyectoService.crearProyecto(validacion.data);
    res.status(201).json(proyecto);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};