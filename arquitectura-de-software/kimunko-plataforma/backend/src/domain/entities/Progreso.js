import { TIPOS_EVENTO, validarEvento } from './EventoAprendizaje.js';
import { EventosFueraDeOrdenError } from '../errors.js';

// Proyección: el avance NO es la fuente de verdad, se calcula a partir de los eventos.
// Guarda la última secuencia aplicada:
//  - un evento repetido se ignora (idempotencia: Streams entrega "al menos una vez")
//  - un evento que se salta otro lanza EventosFueraDeOrdenError (hay que reconstruir)
export class Progreso {
    constructor({
        usuarioId,
        cursoId,
        ultimaSecuencia = 0,
        modulosCompletados = [],
        intentosPorQuiz = {},
        mejorPuntaje = {},
        cursoCompletado = false,
    }) {
        Object.assign(this, {
            usuarioId,
            cursoId,
            ultimaSecuencia,
            modulosCompletados: [...modulosCompletados],
            intentosPorQuiz: { ...intentosPorQuiz },
            mejorPuntaje: { ...mejorPuntaje },
            cursoCompletado,
        });
    }

    /** Aplica un evento. Devuelve false si ya estaba aplicado (no cambia nada). */
    aplicar(evento) {
        validarEvento(evento);
        if (evento.secuencia <= this.ultimaSecuencia) return false;
        if (evento.secuencia > this.ultimaSecuencia + 1) {
            throw new EventosFueraDeOrdenError(this.ultimaSecuencia + 1, evento.secuencia);
        }
        const { quizId, moduloId, puntaje, aprobado } = evento.datos;

        switch (evento.tipo) {
            case TIPOS_EVENTO.QUIZ_RENDIDO:
                this.intentosPorQuiz[quizId] = (this.intentosPorQuiz[quizId] ?? 0) + 1;
                this.mejorPuntaje[quizId] = Math.max(this.mejorPuntaje[quizId] ?? 0, puntaje);
                if (aprobado) this.#completarModulo(moduloId);
                break;
            case TIPOS_EVENTO.INTENTOS_REINICIADOS:
                this.intentosPorQuiz[quizId] = 0;
                break;
            case TIPOS_EVENTO.MODULO_COMPLETADO:
                this.#completarModulo(moduloId);
                break;
            case TIPOS_EVENTO.CURSO_COMPLETADO:
                this.cursoCompletado = true;
                break;
            default:
                break; // eventos que no afectan el avance (ej. CertificadoEmitido)
        }
        this.ultimaSecuencia = evento.secuencia;
        return true;
    }

    #completarModulo(moduloId) {
        if (moduloId && !this.modulosCompletados.includes(moduloId)) this.modulosCompletados.push(moduloId);
    }

    /** Reconstruye el avance desde cero leyendo todo el historial. */
    static reconstruir(usuarioId, cursoId, eventos) {
        const progreso = new Progreso({ usuarioId, cursoId });
        for (const e of [...eventos].sort((a, b) => a.secuencia - b.secuencia)) progreso.aplicar(e);
        return progreso;
    }
}
