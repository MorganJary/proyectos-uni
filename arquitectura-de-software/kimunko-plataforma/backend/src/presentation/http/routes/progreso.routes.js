import { Router } from 'express';

export function progresoRoutes(controller) {
    const router = Router();
    router.get('/:cursoId/progreso', controller.obtener);
    return router;
}
