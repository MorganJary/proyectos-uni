import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import dynalite from 'dynalite';
import { CreateTableCommand } from '@aws-sdk/client-dynamodb';
import { crearClienteDynamo } from '../src/infrastructure/dynamo/cliente.js';
import { TABLAS } from '../src/infrastructure/dynamo/tablas.js';
import { DynamoEventoRepository } from '../src/infrastructure/repositories/DynamoEventoRepository.js';
import { DynamoProgresoRepository } from '../src/infrastructure/repositories/DynamoProgresoRepository.js';
import { DynamoQuizRepository } from '../src/infrastructure/repositories/DynamoQuizRepository.js';
import { crearEvento, TIPOS_EVENTO } from '../src/domain/entities/EventoAprendizaje.js';
import { Progreso } from '../src/domain/entities/Progreso.js';
import { ConflictError } from '../src/domain/errors.js';
import { ProyectarEvento } from '../src/application/use-cases/progreso.js';
import { crearApp } from '../src/main/app.js';

// Pruebas de los adaptadores contra un DynamoDB local (dynalite): habla el mismo protocolo que AWS,
// así que las escrituras condicionales y las Query se prueban de verdad, sin cuenta de AWS ni Docker.
let servidor;
let client;

before(async () => {
    servidor = dynalite({ createTableMs: 0 });
    await new Promise((listo) => servidor.listen(0, listo));
    client = crearClienteDynamo({
        endpoint: `http://localhost:${servidor.address().port}`,
        credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    });
    for (const t of Object.values(TABLAS)) {
        await client.send(
            new CreateTableCommand({ TableName: t.nombre, BillingMode: 'PAY_PER_REQUEST', ...t.definicion }),
        );
    }
});

after(async () => {
    client.destroy();
    await new Promise((listo) => servidor.close(listo));
});

let n = 0;
const nuevoUsuario = () => `u${++n}`; // cada prueba usa su propio usuario para no mezclar datos
const rendido = (usuarioId, secuencia, puntaje = 50) =>
    crearEvento({
        tipo: TIPOS_EVENTO.QUIZ_RENDIDO,
        usuarioId,
        cursoId: 'c1',
        secuencia,
        fecha: '2026-10-25T10:00:00Z',
        datos: { quizId: 'q1', moduloId: 'm4', puntaje, aprobado: puntaje >= 60 },
    });

test('dynamo: guarda un evento y lo devuelve igual al leer el historial', async () => {
    const repo = new DynamoEventoRepository({ client });
    const u = nuevoUsuario();
    await repo.agregar(rendido(u, 1));
    const [leido] = await repo.listarPorStream(u, 'c1');
    assert.deepEqual(leido, { ...rendido(u, 1) }); // sin el atributo interno "streamId"
});

test('dynamo: rechaza dos eventos con la misma secuencia (escritura condicional)', async () => {
    const repo = new DynamoEventoRepository({ client });
    const u = nuevoUsuario();
    await repo.agregar(rendido(u, 1, 40));
    await assert.rejects(repo.agregar(rendido(u, 1, 90)), ConflictError);
    const eventos = await repo.listarPorStream(u, 'c1');
    assert.equal(eventos.length, 1);
    assert.equal(eventos[0].datos.puntaje, 40); // el primero no se pisó
});

test('dynamo: el historial sale ordenado por secuencia numérica, no como texto', async () => {
    const repo = new DynamoEventoRepository({ client });
    const u = nuevoUsuario();
    for (const s of [10, 2, 1]) await repo.agregar(rendido(u, s));
    const secuencias = (await repo.listarPorStream(u, 'c1')).map((e) => e.secuencia);
    assert.deepEqual(secuencias, [1, 2, 10]);
});

test('dynamo: el progreso no pisa una versión más nueva, pero sí acepta la misma', async () => {
    const repo = new DynamoProgresoRepository({ client });
    const u = nuevoUsuario();
    await repo.guardar(new Progreso({ usuarioId: u, cursoId: 'c1', ultimaSecuencia: 3, modulosCompletados: ['m1'] }));
    await assert.rejects(
        repo.guardar(new Progreso({ usuarioId: u, cursoId: 'c1', ultimaSecuencia: 2 })),
        ConflictError,
    );
    await repo.guardar(new Progreso({ usuarioId: u, cursoId: 'c1', ultimaSecuencia: 3, modulosCompletados: ['m1'] }));

    const p = await repo.buscar(u, 'c1');
    assert.ok(p instanceof Progreso);
    assert.equal(p.ultimaSecuencia, 3);
    assert.deepEqual(p.modulosCompletados, ['m1']);
    assert.equal(await repo.buscar('nadie', 'c1'), null);
});

test('dynamo: el quiz vuelve como entidad y sabe calificarse', async () => {
    const { PutCommand } = await import('@aws-sdk/lib-dynamodb');
    await client.send(
        new PutCommand({
            TableName: TABLAS.quizzes.nombre,
            Item: {
                id: 'qd1',
                moduloId: 'm4',
                puntajeMinimo: 60,
                maxIntentos: 3,
                preguntas: [{ id: 'p1', correcta: 'a' }],
            },
        }),
    );
    const repo = new DynamoQuizRepository({ client });
    const quiz = await repo.buscarPorId('qd1');
    assert.equal(quiz.calificar({ p1: 'a' }).aprobado, true);
    assert.equal(await repo.buscarPorId('no-existe'), null);
});

test('dynamo: el componente completo funciona con DynamoDB cambiando solo los repositorios', async (t) => {
    const { PutCommand } = await import('@aws-sdk/lib-dynamodb');
    await client.send(
        new PutCommand({
            TableName: TABLAS.quizzes.nombre,
            Item: {
                id: 'qd2',
                moduloId: 'm4',
                puntajeMinimo: 60,
                maxIntentos: 2,
                preguntas: [
                    { id: 'p1', correcta: 'a' },
                    { id: 'p2', correcta: 'b' },
                ],
            },
        }),
    );
    const eventoRepo = new DynamoEventoRepository({ client });
    const progresoRepo = new DynamoProgresoRepository({ client });
    const app = crearApp({ quizRepo: new DynamoQuizRepository({ client }), eventoRepo, progresoRepo });
    const server = app.listen(0);
    t.after(() => server.close());

    const u = nuevoUsuario();
    const base = `http://localhost:${server.address().port}`;
    const headers = { 'Content-Type': 'application/json', 'x-usuario-id': u };
    const rendir = (respuestas) =>
        fetch(`${base}/quizzes/qd2/intentos`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ cursoId: 'c1', respuestas }),
        });

    assert.equal((await rendir({ p1: 'b', p2: 'a' })).status, 201); // reprueba
    assert.equal((await rendir({ p1: 'a', p2: 'a' })).status, 201); // reprueba otra vez
    assert.equal((await rendir({ p1: 'a', p2: 'b' })).status, 409); // agotó los 2 intentos

    // En AWS esto lo hace la Lambda que escucha DynamoDB Streams; aquí se llama al proyector a mano.
    const proyectar = new ProyectarEvento(progresoRepo, eventoRepo);
    for (const evento of await eventoRepo.listarPorStream(u, 'c1')) await proyectar.execute(evento);

    const avance = await (await fetch(`${base}/cursos/c1/progreso`, { headers })).json();
    assert.equal(avance.intentosPorQuiz.qd2, 2);
    assert.equal(avance.ultimaSecuencia, 2);
});