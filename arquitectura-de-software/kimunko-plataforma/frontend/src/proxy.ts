import { NextResponse, type NextRequest } from 'next/server';

// Rutas públicas que cualquiera puede visitar sin iniciar sesión
const PUBLIC_ROUTES = [
  '/login',
  '/registro',
  '/recuperar-clave',
  '/certificado/publico',
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Ignorar archivos de sistema, imágenes y estáticos de Next.js
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // 2. Leer las cookies de autenticación de Cognito
  const token = request.cookies.get('cognito_id_token')?.value || request.cookies.get('session')?.value;
  const userRole = request.cookies.get('user_role')?.value; // 'admin' | 'trabajador'

  const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
  const isAdminRoute = pathname.startsWith('/admin');

  // 3. Regla 1: Usuario NO autenticado intentando entrar a rutas privadas
  if (!token && !isPublicRoute) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4. Regla 2: Usuario Autenticado intentando entrar a /login o /registro
  if (token && isPublicRoute && !pathname.startsWith('/certificado/publico')) {
    return NextResponse.redirect(new URL('/inicio', request.url));
  }

  // 5. Regla 3: Control de acceso por Rol (Trabajador intentando entrar a /admin)
  if (token && isAdminRoute) {
    if (userRole !== 'admin' && userRole !== 'staff') {
      // Redirige al trabajador a su panel principal si intenta vulnerar /admin
      return NextResponse.redirect(new URL('/inicio', request.url));
    }
  }

  return NextResponse.next();
}

// Configuración de rutas que intercepta el Middleware
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
