import { Progreso } from '../../domain/entities/Progreso.js';
import { ConflictError, EventosFueraDeOrdenError } from '../../domain/errors.js';

// Guarda sin pisar una versión más nueva: si otra proyección ya guardó algo más reciente, se queda esa.
async function guardarSinPisar(progresoRepo, progreso) {
    try {
        await progresoRepo.guardar(progreso);
        return progreso;
    } catch (err) {
        if (!(err instanceof ConflictError)) throw err;
        return progresoRepo.buscar(progreso.usuarioId, progreso.cursoId);
    }
}

// El proyector: en AWS lo invocará la Lambda que escucha DynamoDB Streams, un evento a la vez.
export class ProyectarEvento {
    constructor(progresoRepo, eventoRepo) {
        Object.assign(this, { progresoRepo, eventoRepo });
    }

    async execute(evento) {
        const progreso =
            (await this.progresoRepo.buscar(evento.usuarioId, evento.cursoId)) ??
            new Progreso({ usuarioId: evento.usuarioId, cursoId: evento.cursoId });
        try {
            if (!progreso.aplicar(evento)) return progreso; // repetido: nada que hacer
            return guardarSinPisar(this.progresoRepo, progreso);
        } catch (err) {
            if (!(err instanceof EventosFueraDeOrdenError) || !this.eventoRepo) throw err;
            // Se saltó un evento: el event store sí los tiene todos, así que se recalcula desde ahí.
            return new ReconstruirProgreso(this.eventoRepo, this.progresoRepo).execute(evento);
        }
    }
}

// Si la proyección se daña o cambia su forma, se recalcula desde el historial completo.
export class ReconstruirProgreso {
    constructor(eventoRepo, progresoRepo) {
        Object.assign(this, { eventoRepo, progresoRepo });
    }

    async execute({ usuarioId, cursoId }) {
        const eventos = await this.eventoRepo.listarPorStream(usuarioId, cursoId);
        return guardarSinPisar(this.progresoRepo, Progreso.reconstruir(usuarioId, cursoId, eventos));
    }
}

export class ObtenerProgreso {
    constructor(progresoRepo) {
        this.progresoRepo = progresoRepo;
    }

    async execute({ usuarioId, cursoId }) {
        return (await this.progresoRepo.buscar(usuarioId, cursoId)) ?? new Progreso({ usuarioId, cursoId });
    }
}
