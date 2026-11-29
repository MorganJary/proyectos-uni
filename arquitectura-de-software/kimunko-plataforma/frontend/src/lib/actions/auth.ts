// ==========================================
// CÓDIGO COMPLETO PARA: src/lib/actions/auth.ts
// (Incluye todas las Server Actions para AWS Cognito y soluciona el build error)
// ==========================================

'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api/kimunko';

export interface AuthState {
  error?: string;
  success?: boolean;
  requiresConfirmation?: boolean;
  email?: string;
  field?: string;
}

// Alias de tipo para compatibilidad con componentes que usan ActionResult
export type ActionResult = AuthState;

/**
 * Action para Iniciar Sesión con AWS Cognito
 */
export async function loginAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Por favor, ingresa tu correo y contraseña.' };
  }

  try {
    const response = await api.post<{
      idToken: string;
      accessToken: string;
      refreshToken: string;
      user: {
        id: string;
        email: string;
        nombre: string;
        rol: string;
      };
    }>('/auth/login', { email, password });

    const cookieStore = await cookies();

    cookieStore.set('cognito_id_token', response.idToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    cookieStore.set('user_role', response.user.rol || 'trabajador', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: 'Error al intentar iniciar sesión. Inténtalo nuevamente.' };
  }
}

/**
 * Action para Registrar un nuevo usuario (CU-01 / CU-02)
 */
export async function registerAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const nombre = formData.get('nombre') as string;
  const rut = formData.get('rut') as string;
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const fechaNacimiento = formData.get('fechaNacimiento') as string;

  if (!nombre || !rut || !email || !password) {
    return { error: 'Todos los campos obligatorios deben ser completados.' };
  }

  try {
    await api.post('/auth/registro', {
      nombre,
      rut,
      email,
      password,
      fechaNacimiento,
    });

    return { success: true, requiresConfirmation: true, email };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: 'Error al registrar la cuenta.' };
  }
}

/**
 * Action para Confirmar el Código de Verificación OTP de Cognito
 */
export async function confirmRegisterAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const code = formData.get('code') as string;

  if (!email || !code) {
    return { error: 'Ingresa el código enviado a tu correo.' };
  }

  try {
    await api.post('/auth/confirmar-registro', { email, code });
    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: 'Código inválido o expirado.' };
  }
}

/**
 * Action para Solicitar Recuperación de Contraseña (CU-04)
 */
export async function forgotPasswordAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;

  if (!email) {
    return { error: 'Por favor, ingresa tu correo electrónico.' };
  }

  try {
    await api.post('/auth/recuperar-clave', { email });
    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: 'Error al solicitar la recuperación de contraseña.' };
  }
}

/**
 * Action para Restablecer la Contraseña con Código OTP (CU-04)
 */
export async function resetPasswordAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const code = formData.get('code') as string;
  const password = formData.get('password') as string;

  if (!code || !password) {
    return { error: 'Por favor, ingresa el código y la nueva contraseña.' };
  }

  try {
    await api.post('/auth/restablecer-clave', { email, code, password });
    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: 'Error al restablecer la contraseña.' };
  }
}

/**
 * Action para Cerrar Sesión y destruir cookies
 */
export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete('cognito_id_token');
  cookieStore.delete('user_role');
  redirect('/login');
}