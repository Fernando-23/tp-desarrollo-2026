import express from "express";
import cors from "cors";
import { ProyectoRepository } from './repositories/ProyectoRepository.js';
import { ProyectoService } from './services/ProyectoService.js';
import { ProyectoController } from './controllers/ProyectoController.js';

const app = express();
app.use(express.json());
app.use(cors());


const proyectoRepository = new ProyectoRepository();
const proyectoService = new ProyectoService(proyectoRepository);

const proyectoRouter = ProyectoController.crearController(proyectoService);

app.use('/api/proyectos', proyectoRouter);

export default app;