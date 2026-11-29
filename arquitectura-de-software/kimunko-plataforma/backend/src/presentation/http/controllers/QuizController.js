import { UnauthorizedError } from '../../../domain/errors.js';

// Capa Presentación: traduce HTTP <-> casos de uso. Sin reglas de negocio aquí.
// Express 5 captura los errores de funciones async automáticamente.
export class QuizController {
    constructor({ rendir }) {
        this.uc = { rendir };
    }

    // POST /quizzes/:quizId/intentos
    rendir = async (req, res) => {
        // Por ahora el usuario llega en una cabecera. En AWS lo pondrá API Gateway después de validar el JWT.
        const usuarioId = req.get('x-usuario-id');
        if (!usuarioId) throw new UnauthorizedError('falta la sesión');

        const resultado = await this.uc.rendir.execute({
            usuarioId,
            cursoId: req.body?.cursoId,
            quizId: req.params.quizId,
            respuestas: req.body?.respuestas,
        });
        res.status(201).json(resultado);
    };
}
