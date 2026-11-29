import { QuizRepository } from '../../domain/repositories/QuizRepository.js';

// Adaptador en memoria (pruebas). Mañana DynamoQuizRepository, sin tocar dominio ni casos de uso.
export class InMemoryQuizRepository extends QuizRepository {
    #datos = new Map();

    constructor(quizzes = []) {
        super();
        for (const q of quizzes) this.#datos.set(q.id, q);
    }

    async buscarPorId(id) {
        return this.#datos.get(id) ?? null;
    }
}
