import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEvento, TIPOS_EVENTO } from '../src/domain/entities/EventoAprendizaje.js';
import { InMemoryEventoRepository } from '../src/infrastructure/repositories/InMemoryEventoRepository.js';
import { InMemoryProgresoRepository } from '../src/infrastructure/repositories/InMemoryProgresoRepository.js';
import { ProyectarEvento, ReconstruirProgreso, ObtenerProgreso } from '../src/application/use-cases/progreso.js';

const ev = (secuencia, tipo, datos) =>
    crearEvento({
        tipo,
        usuarioId: 'u1',
        cursoId: 'c1',
        secuencia,
        fecha: '2026-10-17T10:00:00Z',
        datos,
    });
const reprobado = ev(1, TIPOS_EVENTO.QUIZ_RENDIDO, { quizId: 'q1', moduloId: 'm4', puntaje: 50, aprobado: false });
const aprobado = ev(2, TIPOS_EVENTO.QUIZ_RENDIDO, { quizId: 'q1', moduloId: 'm4', puntaje: 100, aprobado: true });

test('aprobar el quiz completa su módulo y guarda el mejor puntaje', async () => {
    const repo = new InMemoryProgresoRepository();
    const proyectar = new ProyectarEvento(repo);
    await proyectar.execute(reprobado);
    const p = await proyectar.execute(aprobado);
    assert.deepEqual(p.modulosCompletados, ['m4']);
    assert.equal(p.mejorPuntaje.q1, 100);
    assert.equal(p.intentosPorQuiz.q1, 2);
});

test('es idempotente: el mismo evento dos veces cuenta una sola vez', async () => {
    const repo = new InMemoryProgresoRepository();
    const proyectar = new ProyectarEvento(repo);
    await proyectar.execute(reprobado);
    await proyectar.execute(reprobado); // reentrega de DynamoDB Streams
    const p = await new ObtenerProgreso(repo).execute({ usuarioId: 'u1', cursoId: 'c1' });
    assert.equal(p.intentosPorQuiz.q1, 1);
    assert.equal(p.ultimaSecuencia, 1);
});

test('el reinicio del administrador deja los intentos en cero', async () => {
    const repo = new InMemoryProgresoRepository();
    const proyectar = new ProyectarEvento(repo);
    await proyectar.execute(reprobado);
    const p = await proyectar.execute(ev(2, TIPOS_EVENTO.INTENTOS_REINICIADOS, { quizId: 'q1' }));
    assert.equal(p.intentosPorQuiz.q1, 0);
});

test('reconstruir desde los eventos da el mismo resultado que proyectar uno a uno', async () => {
    const eventos = new InMemoryEventoRepository();
    await eventos.agregar(reprobado);
    await eventos.agregar(aprobado);

    const incremental = new InMemoryProgresoRepository();
    await new ProyectarEvento(incremental).execute(reprobado);
    await new ProyectarEvento(incremental).execute(aprobado);

    const reconstruido = await new ReconstruirProgreso(eventos, new InMemoryProgresoRepository()).execute({
        usuarioId: 'u1',
        cursoId: 'c1',
    });
    const esperado = await incremental.buscar('u1', 'c1');
    assert.deepEqual({ ...reconstruido }, { ...esperado });
});

test('sin eventos el avance parte vacío', async () => {
    const p = await new ObtenerProgreso(new InMemoryProgresoRepository()).execute({ usuarioId: 'u9', cursoId: 'c1' });
    assert.deepEqual(p.modulosCompletados, []);
    assert.equal(p.ultimaSecuencia, 0);
});
