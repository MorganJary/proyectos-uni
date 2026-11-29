import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEvento, TIPOS_EVENTO } from '../src/domain/entities/EventoAprendizaje.js';
import { Progreso } from '../src/domain/entities/Progreso.js';
import { DomainError } from '../src/domain/errors.js';
import { InMemoryEventoRepository } from '../src/infrastructure/repositories/InMemoryEventoRepository.js';
import { InMemoryProgresoRepository } from '../src/infrastructure/repositories/InMemoryProgresoRepository.js';
import { ProyectarEvento } from '../src/application/use-cases/progreso.js';

const aprobo = (secuencia, n) =>
    crearEvento({
        tipo: TIPOS_EVENTO.QUIZ_RENDIDO,
        usuarioId: 'u1',
        cursoId: 'c1',
        secuencia,
        fecha: '2026-10-19T10:00:00Z',
        datos: { quizId: `q${n}`, moduloId: `m${n}`, puntaje: 100, aprobado: true },
    });

async function storeCon(...eventos) {
    const repo = new InMemoryEventoRepository();
    for (const e of eventos) await repo.agregar(e);
    return repo;
}

test('falla 2: un evento que se salta otro dispara la reconstrucción y no se pierde nada', async () => {
    const e1 = aprobo(1, 1),
        e2 = aprobo(2, 2),
        e3 = aprobo(3, 3);
    const proyectar = new ProyectarEvento(new InMemoryProgresoRepository(), await storeCon(e1, e2, e3));
    await proyectar.execute(e1);
    const p = await proyectar.execute(e3); // el 2 todavía no llega por Streams
    assert.deepEqual(p.modulosCompletados, ['m1', 'm2', 'm3']);
    assert.equal(p.ultimaSecuencia, 3);
    const tarde = await proyectar.execute(e2); // llega tarde: ya estaba aplicado
    assert.deepEqual(tarde.modulosCompletados, ['m1', 'm2', 'm3']);
});

test('falla 3: no se puede crear un QuizRendido sin puntaje', () => {
    assert.throws(
        () =>
            crearEvento({
                tipo: TIPOS_EVENTO.QUIZ_RENDIDO,
                usuarioId: 'u1',
                cursoId: 'c1',
                secuencia: 1,
                datos: { quizId: 'q1', aprobado: true },
            }),
        DomainError,
    );
});

test('falla 4: una secuencia en texto se rechaza al crear y al proyectar', () => {
    assert.throws(
        () =>
            crearEvento({
                tipo: TIPOS_EVENTO.MODULO_COMPLETADO,
                usuarioId: 'u1',
                cursoId: 'c1',
                secuencia: '10',
                datos: { moduloId: 'm1' },
            }),
        DomainError,
    );
    const progreso = new Progreso({ usuarioId: 'u1', cursoId: 'c1' });
    assert.throws(() => progreso.aplicar({ ...aprobo(1, 1), secuencia: '1' }), DomainError);
});

test('falla 5: dos proyecciones en paralelo no se pisan', async () => {
    const e1 = aprobo(1, 1),
        e2 = aprobo(2, 2);
    const progresoRepo = new InMemoryProgresoRepository();
    const proyectar = new ProyectarEvento(progresoRepo, await storeCon(e1, e2));
    await Promise.all([proyectar.execute(e1), proyectar.execute(e2)]);
    const final = await progresoRepo.buscar('u1', 'c1');
    assert.deepEqual([...final.modulosCompletados].sort(), ['m1', 'm2']);
    assert.equal(final.ultimaSecuencia, 2);
});

test('un reinicio de intentos sin quizId se rechaza', () => {
    assert.throws(
        () =>
            crearEvento({
                tipo: TIPOS_EVENTO.INTENTOS_REINICIADOS,
                usuarioId: 'u1',
                cursoId: 'c1',
                secuencia: 1,
                datos: {},
            }),
        /IntentosReiniciados sin quizId/,
    );
});
