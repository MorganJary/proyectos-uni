// Puerto (contrato). Append-only: los eventos nunca se modifican ni se borran (Event Sourcing).
export class EventoRepository {
    async agregar(evento) {
        throw new Error('no implementado');
    }
    async listarPorStream(usuarioId, cursoId) {
        throw new Error('no implementado');
    }
}
