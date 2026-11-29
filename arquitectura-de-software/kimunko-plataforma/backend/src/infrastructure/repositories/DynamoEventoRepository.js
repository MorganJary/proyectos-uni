import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { EventoRepository } from '../../domain/repositories/EventoRepository.js';
import { ConflictError } from '../../domain/errors.js';
import { TABLAS } from '../dynamo/tablas.js';

const clave = (usuarioId, cursoId) => `${usuarioId}#${cursoId}`;

// Adaptador DynamoDB del event store. Cumple el mismo contrato que InMemoryEventoRepository:
// append-only y sin dos eventos con la misma secuencia.
// No tiene suscribir(): en AWS el aviso al proyector lo da DynamoDB Streams, no este código.
export class DynamoEventoRepository extends EventoRepository {
    constructor({ client, tabla = TABLAS.eventos.nombre }) {
        super();
        Object.assign(this, { client, tabla });
    }

    async agregar(evento) {
        try {
            await this.client.send(
                new PutCommand({
                    TableName: this.tabla,
                    Item: { streamId: clave(evento.usuarioId, evento.cursoId), ...evento },
                    // Escritura condicional: si ya existe esa secuencia, DynamoDB la rechaza.
                    // Esto da idempotencia y control de concurrencia sin bloqueos.
                    ConditionExpression: 'attribute_not_exists(secuencia)',
                }),
            );
        } catch (err) {
            if (err.name === 'ConditionalCheckFailedException') {
                throw new ConflictError(`evento ${evento.secuencia} ya registrado`);
            }
            throw err;
        }
        return evento;
    }

    async listarPorStream(usuarioId, cursoId) {
        const eventos = [];
        let desde;
        // Una Query devuelve hasta 1 MB por página: se recorre hasta el final.
        do {
            const r = await this.client.send(
                new QueryCommand({
                    TableName: this.tabla,
                    KeyConditionExpression: 'streamId = :s',
                    ExpressionAttributeValues: { ':s': clave(usuarioId, cursoId) },
                    ScanIndexForward: true, // orden por secuencia ascendente
                    ConsistentRead: true, // lee lo recién escrito: el límite de intentos depende de esto
                    ExclusiveStartKey: desde,
                }),
            );
            for (const { streamId, ...evento } of r.Items ?? []) eventos.push(evento);
            desde = r.LastEvaluatedKey;
        } while (desde);
        return eventos;
    }
}