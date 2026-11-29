import { UnauthorizedError } from '../../../domain/errors.js';

// Capa Presentación: traduce HTTP <-> casos de uso. Sin reglas de negocio aquí.
export class ProgresoController {
    constructor({ obtener }) {
        this.uc = { obtener };
    }

    // GET /cursos/:cursoId/progreso
    obtener = async (req, res) => {
        // Por ahora el usuario llega en una cabecera. En AWS lo pondrá API Gateway después de validar el JWT.
        const usuarioId = req.get('x-usuario-id');
        if (!usuarioId) throw new UnauthorizedError('falta la sesión');

        res.json(await this.uc.obtener.execute({ usuarioId, cursoId: req.params.cursoId }));
    };
}
