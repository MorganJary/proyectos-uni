import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ProgresoRepository } from '../../domain/repositories/ProgresoRepository.js';
import { Progreso } from '../../domain/entities/Progreso.js';
import { ConflictError } from '../../domain/errors.js';
import { TABLAS } from '../dynamo/tablas.js';

// Adaptador DynamoDB del modelo de lectura (la proyección).
// Misma regla que InMemoryProgresoRepository: nunca pisar una versión más nueva.
// Aquí la cumple DynamoDB con una escritura condicional, así que funciona aunque
// dos Lambdas del proyector guarden al mismo tiempo.
export class DynamoProgresoRepository extends ProgresoRepository {
    constructor({ client, tabla = TABLAS.progreso.nombre }) {
        super();
        Object.assign(this, { client, tabla });
    }

    async buscar(usuarioId, cursoId) {
        const r = await this.client.send(
            new GetCommand({ TableName: this.tabla, Key: { usuarioId, cursoId }, ConsistentRead: true }),
        );
        return r.Item ? new Progreso(r.Item) : null;
    }

    async guardar(progreso) {
        try {
            await this.client.send(
                new PutCommand({
                    TableName: this.tabla,
                    Item: { ...progreso }, // objeto plano: el DocumentClient no acepta instancias de clase
                    // Se permite la misma secuencia (reproyectar da el mismo estado); se rechaza una más vieja.
                    ConditionExpression: 'attribute_not_exists(usuarioId) OR ultimaSecuencia <= :s',
                    ExpressionAttributeValues: { ':s': progreso.ultimaSecuencia },
                }),
            );
        } catch (err) {
            if (err.name === 'ConditionalCheckFailedException') {
                throw new ConflictError('ya hay una versión más nueva del progreso');
            }
            throw err;
        }
        return progreso;
    }
}