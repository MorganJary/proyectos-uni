// Puerto (contrato) del modelo de lectura. Se puede borrar y recalcular desde los eventos sin perder nada.
// Regla del contrato: guardar() NUNCA pisa una versión más nueva. Si lo guardado tiene una
// ultimaSecuencia mayor que la que se intenta guardar, lanza ConflictError.
// En DynamoDB esto es una escritura condicional (ConditionExpression sobre ultimaSecuencia).
export class ProgresoRepository {
    async buscar(usuarioId, cursoId) {
        throw new Error('no implementado');
    }
    async guardar(progreso) {
        throw new Error('no implementado');
    }
}
