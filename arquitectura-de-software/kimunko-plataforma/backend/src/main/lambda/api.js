import serverless from 'serverless-http';
import { crearApp } from '../app.js';
import { crearRepositoriosDynamo } from '../dynamo.js';

// Entrada de la Lambda de la API (la invoca API Gateway).
// Es la misma app Express de siempre: solo cambia que recibe repositorios Dynamo.
// Se arma FUERA del handler para reutilizarla entre invocaciones (menos trabajo en cada request).
// El repositorio Dynamo no tiene suscribir(), así que aquí no se proyecta: lo hace la Lambda del proyector.
const app = crearApp(crearRepositoriosDynamo());

export const handler = serverless(app);
