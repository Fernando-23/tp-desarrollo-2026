export class ColectivoController {
    
    constructor(colectivoService) {
        this.colectivoService = colectivoService;
    }

    configurarRutas() {
        const router = express.Router();
        
        router.post('/',this.cargarColectivo.bind(this));
        router.get('/:colectivoId',this.obtenerColectivoPorId.bind(this));  

        return router;
   }

   static crearColectivoController(colectivoService) {
        const controller = new ColectivoController(colectivoService);
        return controller.configurarRutas();
    }

}