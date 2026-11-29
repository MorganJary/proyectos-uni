import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import dynalite from 'dynalite';
import { CreateTableCommand } from '@aws-sdk/client-dynamodb';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { crearClienteDynamo } from '../src/infrastructure/dynamo/cliente.js';
import { TABLAS } from '../src/infrastructure/dynamo/tablas.js';

// Prueba los dos handlers Lambda como los invoca AWS: con el evento de API Gateway (HTTP API, formato 2.0)
// y con el lote de DynamoDB Streams. DynamoDB es local (dynalite), igual que en dynamo.repositorios.test.js.
let servidor;
let client;
let api;
let proyector;

before(async () => {
    servidor = dynalite({ createTableMs: 0 });
    await new Promise((listo) => servidor.listen(0, listo));
    // Mismas variables que pondrá Terraform en la Lambda, más el endpoint local y credenciales falsas.
    process.env.DYNAMODB_ENDPOINT = `http://localhost:${servidor.address().port}`;
    process.env.AWS_ACCESS_KEY_ID = 'local';
    process.env.AWS_SECRET_ACCESS_KEY = 'local';

    client = crearClienteDynamo({ endpoint: process.env.DYNAMODB_ENDPOINT });
    for (const t of Object.values(TABLAS)) {
        await client.send(
            new CreateTableCommand({ TableName: t.nombre, BillingMode: 'PAY_PER_REQUEST', ...t.definicion }),
        );
    }
    await client.send(
        new PutCommand({
            TableName: TABLAS.quizzes.nombre,
            Item: {
                id: 'q1',
                moduloId: 'm4',
                puntajeMinimo: 60,
                maxIntentos: 3,
                preguntas: [
                    { id: 'p1', correcta: 'a' },
                    { id: 'p2', correcta: 'b' },
                ],
            },
        }),
    );
    // Se importan después de definir las variables: cada handler arma sus repositorios al cargar.
    ({ handler: api } = await import('../src/main/lambda/api.js'));
    ({ handler: proyector } = await import('../src/main/lambda/proyector.js'));
});

after(async () => {
    client.destroy();
    await new Promise((listo) => servidor.close(listo));
});

// Evento que API Gateway (HTTP API) le entrega a la Lambda
const peticion = (method, path, { usuarioId, body } = {}) => ({
    version: '2.0',
    routeKey: '$default',
    rawPath: path,
    rawQueryString: '',
    headers: { 'content-type': 'application/json', ...(usuarioId && { 'x-usuario-id': usuarioId }) },
    requestContext: { http: { method, path, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1' } },
    body: body ? JSON.stringify(body) : undefined,
    isBase64Encoded: false,
});

// Registro que DynamoDB Streams le entrega a la Lambda del proyector
const registro = (item, secuenciaStream, eventName = 'INSERT') => ({
    eventName,
    dynamodb: { NewImage: marshall(item), SequenceNumber: String(secuenciaStream) },
});

const leerEventos = async (usuarioId) => {
    const { DynamoEventoRepository } = await import('../src/infrastructure/repositories/DynamoEventoRepository.js');
    return new DynamoEventoRepository({ client }).listarPorStream(usuarioId, 'c1');
};

test('lambda api: sin sesión responde 401', async () => {
    const r = await api(peticion('POST', '/quizzes/q1/intentos', { body: { cursoId: 'c1', respuestas: {} } }));
    assert.equal(r.statusCode, 401);
});

test('lambda api: rendir un quiz guarda el evento en DynamoDB', async () => {
    const r = await api(
        peticion('POST', '/quizzes/q1/intentos', {
            usuarioId: 'u1',
            body: { cursoId: 'c1', respuestas: { p1: 'a', p2: 'a' } },
        }),
    );
    assert.equal(r.statusCode, 201);
    assert.equal(JSON.parse(r.body).aprobado, false);

    const eventos = await leerEventos('u1');
    assert.equal(eventos.length, 1);
    assert.equal(eventos[0].tipo, 'QuizRendido');
});

test('lambda proyector: un INSERT del Stream actualiza el avance que devuelve la API', async () => {
    const u = 'u2';
    await api(
        peticion('POST', '/quizzes/q1/intentos', {
            usuarioId: u,
            body: { cursoId: 'c1', respuestas: { p1: 'a', p2: 'b' } },
        }),
    );
    // Antes de proyectar, el avance está vacío: la consistencia es eventual.
    const antes = JSON.parse((await api(peticion('GET', '/cursos/c1/progreso', { usuarioId: u }))).body);
    assert.equal(antes.ultimaSecuencia, 0);

    const [evento] = await leerEventos(u);
    const respuesta = await proyector({ Records: [registro({ streamId: `${u}#c1`, ...evento }, 100)] });
    assert.deepEqual(respuesta.batchItemFailures, []);

    const despues = JSON.parse((await api(peticion('GET', '/cursos/c1/progreso', { usuarioId: u }))).body);
    assert.equal(despues.ultimaSecuencia, 1);
    assert.deepEqual(despues.modulosCompletados, ['m4']);
});

test('lambda proyector: ignora lo que no es INSERT y reporta el registro que falla sin seguir', async () => {
    const valido = (secuencia) => ({
        streamId: 'u3#c1',
        tipo: 'QuizRendido',
        usuarioId: 'u3',
        cursoId: 'c1',
        secuencia,
        fecha: '2026-10-25T10:00:00Z',
        version: 1,
        datos: { quizId: 'q1', moduloId: 'm4', puntaje: 50, aprobado: false },
    });
    const invalido = { ...valido(2), datos: { quizId: 'q1' } }; // QuizRendido sin puntaje

    const respuesta = await proyector({
        Records: [
            registro(valido(1), 200),
            registro(valido(1), 201, 'MODIFY'), // no debería pasar en un store append-only; se ignora
            registro(invalido, 202),
            registro(valido(3), 203), // no se procesa: el lote se corta en el que falló
        ],
    });
    assert.deepEqual(respuesta.batchItemFailures, [{ itemIdentifier: '202' }]);

    const avance = JSON.parse((await api(peticion('GET', '/cursos/c1/progreso', { usuarioId: 'u3' }))).body);
    assert.equal(avance.ultimaSecuencia, 1);
});
