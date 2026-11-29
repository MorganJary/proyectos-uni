import { crearEvento, TIPOS_EVENTO } from '../../domain/entities/EventoAprendizaje.js';
import { ConflictError, NotFoundError } from '../../domain/errors.js';

// "Máximo de intentos desde el último reinicio" necesita CONSULTAR los eventos anteriores,
// por eso vive aquí y no en la entidad Quiz (igual que asegurarMesaLibre del profesor).
function intentosDesdeUltimoReinicio(eventos, quizId) {
    let intentos = [];
    for (const e of eventos) {
        if (e.datos.quizId !== quizId) continue;
        if (e.tipo === TIPOS_EVENTO.INTENTOS_REINICIADOS) intentos = [];
        if (e.tipo === TIPOS_EVENTO.QUIZ_RENDIDO) intentos.push(e);
    }
    return intentos;
}

export class RendirQuiz {
    // Recibe CONTRATOS, no bases concretas. "ahora" se inyecta para que las pruebas sean deterministas.
    constructor(quizRepo, eventoRepo, ahora = () => new Date().toISOString()) {
        Object.assign(this, { quizRepo, eventoRepo, ahora });
    }

    async execute({ usuarioId, cursoId, quizId, respuestas }) {
        const quiz = await this.quizRepo.buscarPorId(quizId);
        if (!quiz) throw new NotFoundError('Quiz', quizId);

        const eventos = await this.eventoRepo.listarPorStream(usuarioId, cursoId);
        const intentos = intentosDesdeUltimoReinicio(eventos, quizId);
        if (intentos.some((e) => e.datos.aprobado)) throw new ConflictError('ya aprobaste este quiz');
        if (intentos.length >= quiz.maxIntentos) throw new ConflictError('agotaste tus intentos');

        const { puntaje, aprobado, detalle } = quiz.calificar(respuestas);

        await this.eventoRepo.agregar(
            crearEvento({
                tipo: TIPOS_EVENTO.QUIZ_RENDIDO,
                usuarioId,
                cursoId,
                secuencia: (eventos.at(-1)?.secuencia ?? 0) + 1,
                fecha: this.ahora(),
                datos: { quizId, moduloId: quiz.moduloId, puntaje, aprobado },
            }),
        );

        const intento = intentos.length + 1;
        return { puntaje, aprobado, detalle, intento, intentosRestantes: aprobado ? 0 : quiz.maxIntentos - intento };
    }
}
