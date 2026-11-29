import { Router } from 'express';

export function quizRoutes(controller) {
    const router = Router();
    router.post('/:quizId/intentos', controller.rendir);
    return router;
}
