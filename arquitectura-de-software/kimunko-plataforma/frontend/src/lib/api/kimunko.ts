export interface ApiErrorDetail {
  campo?: string;
  mensaje: string;
}

export class ApiError extends Error {
  status: number;
  detalles?: ApiErrorDetail[];

  constructor(message: string, status: number, detalles?: ApiErrorDetail[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detalles = detalles;
  }
}

interface ApiOptions extends RequestInit {
  token?: string;
  idempotencyKey?: string;
}

const API_BASE_URL =
  process.env.KIMUNKO_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:3000';

/**
 * Cliente HTTP unificado para conectar el Frontend con AWS API Gateway.
 * Incluye trazabilidad (x-correlation-id), autenticación (Bearer Token)
 * e idempotencia para mutaciones.
 */
export async function apiFetch<T>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> {
  const { token, idempotencyKey, headers: customHeaders, ...restOptions } = options;

  // Genera un Correlation ID único para seguimiento en AWS CloudWatch
  const correlationId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2, 15);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-correlation-id': correlationId,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    ...(customHeaders as Record<string, string>),
  };

  const url = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const response = await fetch(url, {
    ...restOptions,
    headers,
  });

  // Manejo de respuestas 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.mensaje || data.message || 'Error en la petición a la API',
      response.status,
      data.detalles
    );
  }

  return data as T;
}

// Métodos auxiliares para simplificar llamadas GET, POST, PUT, DELETE
export const api = {
  get: <T>(endpoint: string, options?: ApiOptions) =>
    apiFetch<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown, options?: ApiOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T>(endpoint: string, body?: unknown, options?: ApiOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(endpoint: string, options?: ApiOptions) =>
    apiFetch<T>(endpoint, { ...options, method: 'DELETE' }),
};
