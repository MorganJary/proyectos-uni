import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

// Único lugar que sabe cómo conectarse a DynamoDB. El DocumentClient traduce objetos de
// JavaScript a los tipos de DynamoDB, así los repositorios trabajan con objetos normales.
// endpoint solo se usa en local o en pruebas; en Lambda se omite y el SDK usa la región y el rol (LabRole).
export function crearClienteDynamo({ region = 'us-east-1', endpoint, credentials } = {}) {
    const base = new DynamoDBClient({ region, ...(endpoint && { endpoint }), ...(credentials && { credentials }) });
    return DynamoDBDocumentClient.from(base, {
        marshallOptions: { removeUndefinedValues: true },
    });
}