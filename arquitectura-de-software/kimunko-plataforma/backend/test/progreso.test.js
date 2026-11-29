import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearApp } from '../src/main/app.js';
import { Quiz } from '../src/domain/entities/Quiz.js';
import { InMemoryQuizRepository } from '../src/infrastructure/repositories/InMemoryQuizRepository.js';
import { InMemoryProgresoRepository } from '../src/infrastructure/repositories/InMemoryProgresoRepository.js';

const quiz = () =>
    new Quiz({
        id: 'q1',
        moduloId: 'm4',
        puntajeMinimo: 60,
        maxIntentos: 3,
        preguntas: [
            { id: 'p1', correcta: 'a' },
            { id: 'p2', correcta: 'b' },
        ],
    });
const headers = { 'Content-Type': 'application/json', 'x-usuario-id': 'u1' };

function levantar(t, opciones) {
    const server = crearApp({ quizRepo: new InMemoryQuizRepository([quiz()]), ...opciones }).listen(0);
    t.after(() => server.close());
    const base = `http://localhost:${server.address().port}`;
    return {
        base,
        rendir: (respuestas) =>
            fetch(`${base}/quizzes/q1/intentos`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ cursoId: 'c1', respuestas }),
            }),
        verProgreso: () => fetch(`${base}/cursos/c1/progreso`, { headers }),
    };
}

// Prueba de integración: rendir un quiz por HTTP actualiza el avance (simulando Streams en local).
test('el avance se actualiza al rendir un quiz y se consulta por HTTP', async (t) => {
    const { base, rendir, verProgreso } = levantar(t);

    const sinSesion = await fetch(`${base}/cursos/c1/progreso`);
    assert.equal(sinSesion.status, 401); // UnauthorizedError

    const vacio = await (await verProgreso()).json();
    assert.deepEqual(vacio.modulosCompletados, []); // sin eventos: parte vacío

    assert.equal((await rendir({ p1: 'a', p2: 'b' })).status, 201);

    const avance = await (await verProgreso()).json();
    assert.deepEqual(avance.modulosCompletados, ['m4']); // el proyector reaccionó
    assert.equal(avance.intentosPorQuiz.q1, 1);
    assert.equal(avance.mejorPuntaje.q1, 100);
    assert.equal(avance.ultimaSecuencia, 1);
});

// Si el modelo de lectura se cae, el intento igual queda registrado y el usuario ve su resultado.
test('si la proyección falla, el intento se registra y el usuario no pierde intentos', async (t) => {
    t.mock.method(console, 'error', () => {}); // la falla es intencional: no ensuciar el reporte
    class ProgresoCaido extends InMemoryProgresoRepository {
        async guardar() {
            throw new Error('repositorio de progreso caído');
        }
    }
    const { rendir } = levantar(t, { progresoRepo: new ProgresoCaido() });

    const primero = await rendir({ p1: 'c', p2: 'c' });
    assert.equal(primero.status, 201); // antes era 500
    assert.equal((await primero.json()).intento, 1);

    const segundo = await rendir({ p1: 'c', p2: 'c' });
    assert.equal(segundo.status, 201);
    assert.equal((await segundo.json()).intento, 2); // cuenta bien, sin intentos fantasma
});
