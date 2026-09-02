import express from 'express';
import { crear } from '../controllers/proyectoController.js';

const router = express.Router();
router.post('/', crear);

export default router;