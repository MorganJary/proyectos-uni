import { unmarshall } from '@aws-sdk/util-dynamodb';
import { ProyectarEvento } from '../../application/use-cases/progreso.js';
import { crearRepositoriosDynamo } from '../dynamo.js';

// Entrada de la Lambda del proyector (la invoca DynamoDB Streams de la tabla de eventos).
// Es el equivalente en AWS del suscriptor (Observer) que en local registra app.js.
const { eventoRepo, progresoRepo } = crearRepositoriosDynamo();
const proyectar = new ProyectarEvento(progresoRepo, eventoRepo);

export async function handler(lote) {
    for (const registro of lote.Records ?? []) {
        // El event store es append-only: solo interesan los eventos nuevos.
        if (registro.eventName !== 'INSERT') continue;
        try {
            const { streamId, ...evento } = unmarshall(registro.dynamodb.NewImage);
            await proyectar.execute(evento);
        } catch (err) {
            console.error(`[proyector] falló el registro ${registro.dynamodb.SequenceNumber}:`, err.message);
            // Respuesta parcial del lote: Lambda reintenta DESDE este registro y no repite los anteriores.
            // Se corta aquí porque el orden importa. Requiere ReportBatchItemFailures en el event source mapping.
            return { batchItemFailures: [{ itemIdentifier: registro.dynamodb.SequenceNumber }] };
        }
    }
    return { batchItemFailures: [] };
}
