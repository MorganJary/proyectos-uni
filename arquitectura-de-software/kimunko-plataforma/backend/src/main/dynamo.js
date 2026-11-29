import { crearClienteDynamo } from '../infrastructure/dynamo/cliente.js';
import { TABLAS } from '../infrastructure/dynamo/tablas.js';
import { DynamoEventoRepository } from '../infrastructure/repositories/DynamoEventoRepository.js';
import { DynamoProgresoRepository } from '../infrastructure/repositories/DynamoProgresoRepository.js';
import { DynamoQuizRepository } from '../infrastructure/repositories/DynamoQuizRepository.js';

// Composition Root para AWS: arma los repositorios Dynamo a partir de variables de entorno.
// Los nombres de tabla los define Terraform; si no vienen, se usan los de tablas.js.
// DYNAMODB_ENDPOINT solo se usa en local o en pruebas; en Lambda no se define.
export function crearRepositoriosDynamo(env = process.env) {
    const client = crearClienteDynamo({
        region: env.AWS_REGION ?? 'us-east-1',
        endpoint: env.DYNAMODB_ENDPOINT,
    });
    return {
        quizRepo: new DynamoQuizRepository({ client, tabla: env.TABLA_QUIZZES ?? TABLAS.quizzes.nombre }),
        eventoRepo: new DynamoEventoRepository({ client, tabla: env.TABLA_EVENTOS ?? TABLAS.eventos.nombre }),
        progresoRepo: new DynamoProgresoRepository({ client, tabla: env.TABLA_PROGRESO ?? TABLAS.progreso.nombre }),
    };
}
