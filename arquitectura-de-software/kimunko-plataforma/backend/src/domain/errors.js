export class DomainError extends Error {}

export class NotFoundError extends Error {
    constructor(recurso, id) {
        super(`${recurso} ${id} no existe`);
    }
}

// Una regla de negocio choca con el estado actual (ej.: quiz ya aprobado, versión más nueva ya guardada)
export class ConflictError extends Error {}

// No hay sesión (401)
export class UnauthorizedError extends Error {}

// Hay sesión pero el rol no alcanza (403)
export class ForbiddenError extends Error {}

// Llegó un evento saltándose otro: la proyección debe reconstruirse desde el event store
export class EventosFueraDeOrdenError extends Error {
    constructor(esperada, recibida) {
        super(`se esperaba el evento ${esperada} y llegó el ${recibida}`);
    }
}
