import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quiz } from '../src/domain/entities/Quiz.js';
import { crearEvento, TIPOS_EVENTO } from '../src/domain/entities/EventoAprendizaje.js';
import { ConflictError, NotFoundError } from '../src/domain/errors.js';
import { InMemoryQuizRepository } from '../src/infrastructure/repositories/InMemoryQuizRepository.js';
import { InMemoryEventoRepository } from '../src/infrastructure/repositories/InMemoryEventoRepository.js';
import { RendirQuiz } from '../src/application/use-cases/quizzes.js';

const quiz = new Quiz({
    id: 'q1',
    moduloId: 'm4',
    puntajeMinimo: 60,
    maxIntentos: 2,
    preguntas: [
        { id: 'p1', correcta: 'a' },
        { id: 'p2', correcta: 'b' },
    ],
});

const base = { usuarioId: 'u1', cursoId: 'c1', quizId: 'q1' };
const bien = { p1: 'a', p2: 'b' };
const mal = { p1: 'c', p2: 'c' };

function armar() {
    const eventos = new InMemoryEventoRepository();
    const rendir = new RendirQuiz(new InMemoryQuizRepository([quiz]), eventos, () => '2026-10-16T12:00:00Z');
    return { eventos, rendir };
}

test('aprobar registra un evento QuizRendido', async () => {
    const { eventos, rendir } = armar();
    const r = await rendir.execute({ ...base, respuestas: bien });
    assert.equal(r.aprobado, true);
    const [e] = await eventos.listarPorStream('u1', 'c1');
    assert.equal(e.tipo, TIPOS_EVENTO.QUIZ_RENDIDO);
    assert.equal(e.secuencia, 1);
});

test('reprobar descuenta un intento', async () => {
    const { rendir } = armar();
    const r = await rendir.execute({ ...base, respuestas: mal });
    assert.equal(r.aprobado, false);
    assert.equal(r.intentosRestantes, 1);
});

test('al agotar los intentos lanza ConflictError (409)', async () => {
    const { rendir } = armar();
    await rendir.execute({ ...base, respuestas: mal });
    await rendir.execute({ ...base, respuestas: mal });
    await assert.rejects(() => rendir.execute({ ...base, respuestas: bien }), ConflictError);
});

test('no se puede rendir de nuevo un quiz aprobado', async () => {
    const { rendir } = armar();
    await rendir.execute({ ...base, respuestas: bien });
    await assert.rejects(() => rendir.execute({ ...base, respuestas: bien }), /ya aprobaste/);
});

test('el reinicio del administrador devuelve los intentos', async () => {
    const { eventos, rendir } = armar();
    await rendir.execute({ ...base, respuestas: mal });
    await rendir.execute({ ...base, respuestas: mal });
    await eventos.agregar(
        crearEvento({
            tipo: TIPOS_EVENTO.INTENTOS_REINICIADOS,
            usuarioId: 'u1',
            cursoId: 'c1',
            secuencia: 3,
            fecha: '2026-10-16T13:00:00Z',
            datos: { quizId: 'q1' },
        }),
    );
    const r = await rendir.execute({ ...base, respuestas: bien });
    assert.equal(r.intento, 1);
});

test('quiz inexistente lanza NotFoundError (404)', async () => {
    const { rendir } = armar();
    await assert.rejects(() => rendir.execute({ ...base, quizId: 'nope', respuestas: bien }), NotFoundError);
});
