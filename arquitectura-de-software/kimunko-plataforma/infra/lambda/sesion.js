// ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
// @responsable: Sebastián (Seba) · rol Infraestructura
// Tarea S3 (Plan v4): puente de sesión entre el validador JWT de API Gateway y el backend actual.
// Con exigir_jwt = true, API Gateway ya validó el token de Cognito y entrega sus claims en el evento.
// Este wrapper pone el sub del token en x-usuario-id, que es lo que hoy leen los controladores, sin tocar su código.
import { handler as api } from '../src/main/lambda/api.js';

export async function handler(event, context) {
    const headers = { ...(event.headers ?? {}) };
    delete headers['x-usuario-id']; // nunca se confía en una cabecera que mande el cliente
    const sub = event.requestContext?.authorizer?.jwt?.claims?.sub;
    if (sub) headers['x-usuario-id'] = sub;
    return api({ ...event, headers }, context);
}
// ===== Cambio 5: FIN =====
