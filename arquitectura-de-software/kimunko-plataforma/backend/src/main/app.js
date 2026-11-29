import express from 'express';
import { InMemoryQuizRepository } from '../infrastructure/repositories/InMemoryQuizRepository.js';
import { InMemoryEventoRepository } from '../infrastructure/repositories/InMemoryEventoRepository.js';
import { InMemoryProgresoRepository } from '../infrastructure/repositories/InMemoryProgresoRepository.js';
import { RendirQuiz } from '../application/use-cases/quizzes.js';
import { ObtenerProgreso, ProyectarEvento } from '../application/use-cases/progreso.js';
import { QuizController } from '../presentation/http/controllers/QuizController.js';
import { ProgresoController } from '../presentation/http/controllers/ProgresoController.js';
import { quizRoutes } from '../presentation/http/routes/quiz.routes.js';
import { progresoRoutes } from '../presentation/http/routes/progreso.routes.js';
import { ConflictError, DomainError, ForbiddenError, NotFoundError, UnauthorizedError } from '../domain/errors.js';

// Composition Root: el ÚNICO lugar que conoce todas las capas y las conecta.
// Los repositorios se reemplazan desde afuera: en pruebas por InMemory, en AWS por Dynamo.
export function crearApp({
    quizRepo = new InMemoryQuizRepository(),
    eventoRepo = new InMemoryEventoRepository(),
    progresoRepo = new InMemoryProgresoRepository(),
} = {}) {
    // En local no hay DynamoDB Streams: si el repositorio de eventos permite suscribirse,
    // el proyector reacciona a cada evento nuevo. En AWS esto lo hace la Lambda de Streams.
    if (typeof eventoRepo.suscribir === 'function') {
        const proyectar = new ProyectarEvento(progresoRepo, eventoRepo);
        eventoRepo.suscribir((evento) => proyectar.execute(evento));
    }

    const quizzes = new QuizController({
        rendir: new RendirQuiz(quizRepo, eventoRepo),
    });
    const progreso = new ProgresoController({
        obtener: new ObtenerProgreso(progresoRepo),
    });

    const app = express();
    app.use(express.json());
    app.use('/quizzes', quizRoutes(quizzes));
    app.use('/cursos', progresoRoutes(progreso));

    // Errores de dominio -> códigos HTTP (el dominio no sabe qué es HTTP)
    app.use((err, req, res, next) => {
        if (err instanceof UnauthorizedError) return res.status(401).json({ error: err.message });
        if (err instanceof ForbiddenError) return res.status(403).json({ error: err.message });
        if (err instanceof NotFoundError) return res.status(404).json({ error: err.message });
        if (err instanceof ConflictError) return res.status(409).json({ error: err.message });
        if (err instanceof DomainError) return res.status(400).json({ error: err.message });
        console.error(err);
        res.status(500).json({ error: 'error interno' });
    });
    return app;
}
