import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { QuizRepository } from '../../domain/repositories/QuizRepository.js';
import { Quiz } from '../../domain/entities/Quiz.js';
import { TABLAS } from '../dynamo/tablas.js';

// Adaptador DynamoDB de quizzes. Devuelve una entidad Quiz, no el ítem crudo:
// así el caso de uso puede llamar a quiz.calificar() sin saber de dónde vino el dato.
export class DynamoQuizRepository extends QuizRepository {
    constructor({ client, tabla = TABLAS.quizzes.nombre }) {
        super();
        Object.assign(this, { client, tabla });
    }

    async buscarPorId(id) {
        const r = await this.client.send(new GetCommand({ TableName: this.tabla, Key: { id } }));
        return r.Item ? new Quiz(r.Item) : null;
    }
}