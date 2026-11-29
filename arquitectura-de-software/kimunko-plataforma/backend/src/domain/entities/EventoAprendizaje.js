import { DomainError } from '../errors.js';

// Los eventos son la fuente de verdad del avance. Se versionan para poder cambiar su forma sin reescribir el historial.
export const TIPOS_EVENTO = Object.freeze({
    QUIZ_RENDIDO: 'QuizRendido',
    INTENTOS_REINICIADOS: 'IntentosReiniciados',
    MODULO_COMPLETADO: 'ModuloCompletado',
    CURSO_COMPLETADO: 'CursoCompletado',
    CERTIFICADO_EMITIDO: 'CertificadoEmitido',
});

/** Una sola regla para todo evento, se cree aquí o llegue desde DynamoDB Streams. */
export function validarEvento(evento) {
    const { tipo, usuarioId, cursoId, secuencia, datos = {} } = evento;
    if (!Object.values(TIPOS_EVENTO).includes(tipo)) throw new DomainError(`tipo de evento inválido: ${tipo}`);
    if (!usuarioId || !cursoId) throw new DomainError('usuarioId y cursoId son obligatorios');
    if (!Number.isInteger(secuencia) || secuencia < 1) throw new DomainError(`secuencia inválida: ${secuencia}`);

    if (tipo === TIPOS_EVENTO.QUIZ_RENDIDO) {
        if (!datos.quizId) throw new DomainError('QuizRendido sin quizId');
        if (!Number.isFinite(datos.puntaje) || datos.puntaje < 0 || datos.puntaje > 100) {
            throw new DomainError(`QuizRendido con puntaje inválido: ${datos.puntaje}`);
        }
        if (typeof datos.aprobado !== 'boolean') throw new DomainError('QuizRendido sin aprobado');
    }

    if (tipo === TIPOS_EVENTO.INTENTOS_REINICIADOS && !datos.quizId) {
        throw new DomainError('IntentosReiniciados sin quizId');
    }
    return evento;
}

export function crearEvento({ tipo, usuarioId, cursoId, secuencia, fecha, datos = {} }) {
    return Object.freeze(validarEvento({ tipo, usuarioId, cursoId, secuencia, fecha, version: 1, datos }));
}
