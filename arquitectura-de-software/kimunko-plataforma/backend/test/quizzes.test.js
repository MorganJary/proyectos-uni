import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp } from '../src/main/app.js';
import { Quiz } from '../src/domain/entities/Quiz.js';
import { InMemoryQuizRepository } from '../src/infrastructure/repositories/InMemoryQuizRepository.js';

// Articulación con Ingeniería de Software: prueba de integración por HTTP, como pedidos.test.js del profesor.
test('rendir un quiz por HTTP', async (t) => {
    const quiz = new Quiz({
        id: 'q1',
        moduloId: 'm4',
        puntajeMinimo: 60,
        maxIntentos: 3,
        preguntas: [
            { id: 'p1', correcta: 'a' },
            { id: 'p2', correcta: 'b' },
        ],
    });
    const server = crearApp({ quizRepo: new InMemoryQuizRepository([quiz]) }).listen(0);
    t.after(() => server.close());

    const url = (id) => `http://localhost:${server.address().port}/quizzes/${id}/intentos`;
    const headers = { 'Content-Type': 'application/json', 'x-usuario-id': 'u1' };
    const enviar = (id, cuerpo, h = headers) =>
        fetch(url(id), { method: 'POST', headers: h, body: JSON.stringify(cuerpo) });

    const sinSesion = await enviar('q1', {}, { 'Content-Type': 'application/json' });
    assert.equal(sinSesion.status, 401); // UnauthorizedError

    const incompleto = await enviar('q1', { cursoId: 'c1', respuestas: { p1: 'a' } });
    assert.equal(incompleto.status, 400); // DomainError

    const noExiste = await enviar('qX', { cursoId: 'c1', respuestas: { p1: 'a', p2: 'b' } });
    assert.equal(noExiste.status, 404); // NotFoundError

    const aprobado = await enviar('q1', { cursoId: 'c1', respuestas: { p1: 'a', p2: 'b' } });
    assert.equal(aprobado.status, 201);
    assert.equal((await aprobado.json()).aprobado, true);

    const repetido = await enviar('q1', { cursoId: 'c1', respuestas: { p1: 'a', p2: 'b' } });
    assert.equal(repetido.status, 409); // ConflictError
});
