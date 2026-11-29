import { ProgresoRepository } from '../../domain/repositories/ProgresoRepository.js';
import { Progreso } from '../../domain/entities/Progreso.js';
import { ConflictError } from '../../domain/errors.js';

// Adaptador en memoria (pruebas). Cumple la misma regla que tendrá DynamoProgresoRepository.
// Se rechaza solo una versión MÁS VIEJA (>): guardar la misma secuencia es reproyectar o
// reconstruir, da el mismo estado y debe poder hacerse sin chocar consigo mismo.
export class InMemoryProgresoRepository extends ProgresoRepository {
    #datos = new Map();

    async buscar(usuarioId, cursoId) {
        const guardado = this.#datos.get(`${usuarioId}#${cursoId}`);
        return guardado ? new Progreso(guardado) : null; // copia: nadie modifica lo guardado por fuera
    }

    async guardar(progreso) {
        const clave = `${progreso.usuarioId}#${progreso.cursoId}`;
        const actual = this.#datos.get(clave);
        if (actual && actual.ultimaSecuencia > progreso.ultimaSecuencia) {
            throw new ConflictError('ya hay una versión más nueva del progreso');
        }
        this.#datos.set(clave, structuredClone({ ...progreso }));
        return progreso;
    }
}
