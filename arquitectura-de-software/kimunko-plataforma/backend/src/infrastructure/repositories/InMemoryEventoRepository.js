import { EventoRepository } from '../../domain/repositories/EventoRepository.js';
import { ConflictError } from '../../domain/errors.js';

// Misma garantía que dará DynamoDB con escritura condicional: no hay dos eventos con la misma secuencia.
// Además simula DynamoDB Streams en local: avisa a los suscriptores cada vez que se agrega un evento
// (patrón Observer). En AWS este aviso lo da Streams a la Lambda del proyector.
export class InMemoryEventoRepository extends EventoRepository {
    #eventos = [];
    #suscriptores = [];

    /**
     * Registra un suscriptor y devuelve una función para quitarlo.
     * Ojo: cada crearApp sobre el mismo repositorio suscribe otro proyector. En producción no pasa
     * (una app por proceso, y el repositorio Dynamo no tiene suscribir), y cada prueba usa su propio repo.
     */
    suscribir(funcion) {
        this.#suscriptores.push(funcion);
        return () => {
            this.#suscriptores = this.#suscriptores.filter((f) => f !== funcion);
        };
    }

    async agregar(evento) {
        const repetido = this.#eventos.some(
            (e) => e.usuarioId === evento.usuarioId && e.cursoId === evento.cursoId && e.secuencia === evento.secuencia,
        );
        if (repetido) throw new ConflictError(`evento ${evento.secuencia} ya registrado`);
        this.#eventos.push(Object.freeze({ ...evento }));

        // Igual que con Streams: una falla al proyectar NO interrumpe ni deshace el evento ya guardado.
        // La proyección se puede rehacer desde los eventos (ReconstruirProgreso); el intento del usuario no.
        for (const avisar of this.#suscriptores) {
            try {
                await avisar(evento);
            } catch (err) {
                console.error(`[proyeccion] falló el evento ${evento.secuencia} de ${evento.usuarioId}:`, err.message);
            }
        }
        return evento;
    }

    async listarPorStream(usuarioId, cursoId) {
        return this.#eventos
            .filter((e) => e.usuarioId === usuarioId && e.cursoId === cursoId)
            .sort((a, b) => a.secuencia - b.secuencia);
    }
}
