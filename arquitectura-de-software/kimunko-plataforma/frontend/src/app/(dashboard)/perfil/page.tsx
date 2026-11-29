// ==========================================
// CÓDIGO PARA: src/app/(dashboard)/perfil/page.tsx
// (Migración de Supabase a AWS API Gateway con kimunko.ts)
// ==========================================

import type { Metadata } from 'next'
import Link from 'next/link'
import { api } from '@/lib/api/kimunko'
import { ProfileClient } from './ProfileClient'
import { ActivarNotificaciones } from '@/components/alumco/shared/ActivarNotificaciones'
import { AccessibilityPanel } from '@/components/alumco/shared/AccessibilityPanel'
import { getMyAdminDaysSummary } from '@/lib/actions/admin-days'
import { getUserPreferences } from '@/lib/actions/preferences'
import { Icono } from '@/components/alumco/ds'

export const metadata: Metadata = { title: 'Mi perfil' }

export default async function PerfilPage() {
  let profile: any = null
  let wProgress: any[] = []
  let wCerts: any[] = []
  let wCourses: any[] = []

  try {
    const [profRes, progRes, certRes, courRes] = await Promise.all([
      api.get<any>('/perfil').catch(() => null),
      api.get<any[]>('/cursos/progreso').catch(() => []),
      api.get<any[]>('/certificados/mios').catch(() => []),
      api.get<any[]>('/cursos').catch(() => []),
    ])

    profile = profRes
    wProgress = progRes || []
    wCerts = certRes || []
    wCourses = courRes || []
  } catch (err) {
    console.error('Error al cargar perfil:', err)
  }

  const role = profile?.role ?? 'trabajador'
  const userId = profile?.id ?? 'usuario'
  const isAdminOrProfesor = role === 'admin' || role === 'profesor'

  let completedCount = 0
  let inProgressCount = 0
  let notStartedCount = 0
  let certsCount = 0

  let totalCreated: number | undefined
  let capacitatedWorkers: number | undefined
  let approvalRate: number | undefined
  let totalCerts: number | undefined

  if (isAdminOrProfesor) {
    try {
      const stats = await api.get<any>('/reportes/dashboard').catch(() => null)
      totalCreated = stats?.totalCursos ?? wCourses.length
      capacitatedWorkers = stats?.trabajadoresCapacitados ?? 0
      approvalRate = stats?.tasaAprobacion ?? 0
      totalCerts = stats?.totalCertificados ?? 0
    } catch {
      totalCreated = wCourses.length
      capacitatedWorkers = 0
      approvalRate = 0
      totalCerts = 0
    }
  } else {
    const rawAreas = profile?.area_trabajo
    const workerAreas: string[] = Array.isArray(rawAreas)
      ? rawAreas
      : typeof rawAreas === 'string'
      ? JSON.parse(rawAreas || '[]')
      : []

    const visibleCourseIds = new Set(
      wCourses
        .filter((c) => {
          const tAreas: string[] = Array.isArray(c.target_areas)
            ? c.target_areas
            : typeof c.target_areas === 'string'
            ? JSON.parse(c.target_areas || '[]')
            : []
          return tAreas.length === 0 || tAreas.some((a) => workerAreas.includes(a))
        })
        .map((c) => c.id as string)
    )

    completedCount = wProgress.filter((p) => p.is_completed).length
    inProgressCount = wProgress.filter(
      (p) =>
        !p.is_completed &&
        (Array.isArray(p.completed_modules)
          ? p.completed_modules.length > 0
          : typeof p.completed_modules === 'string' && p.completed_modules !== '[]')
    ).length

    const visibleProgressIds = new Set(
      wProgress.map((p) => p.course_id as string).filter((id) => visibleCourseIds.has(id))
    )
    notStartedCount = Math.max(0, visibleCourseIds.size - visibleProgressIds.size)
    certsCount = wCerts.length
  }

  const adminDays = isAdminOrProfesor ? null : await getMyAdminDaysSummary().catch(() => null)
  const prefs = await getUserPreferences().catch(() => null)

  return (
    <div className="col max-w-4xl mx-auto" style={{ gap: 22 }} data-screen-label="Trabajador · Perfil">
      <div className="entra">
        <h1 className="t-display" style={{ fontSize: 32 }}>Mi perfil</h1>
        <p className="silencio" style={{ marginTop: 4, fontSize: 15 }}>Gestiona tu información personal</p>
      </div>

      <ProfileClient
        userId={userId}
        fullName={profile?.full_name ?? ''}
        rut={profile?.rut ?? null}
        email={profile?.email ?? ''}
        sede={profile?.sede ?? ''}
        areas={Array.isArray(profile?.area_trabajo) ? profile.area_trabajo : []}
        role={role}
        status={profile?.status ?? 'activo'}
        fechaNacimiento={profile?.fecha_nacimiento ?? null}
        avatarUrl={profile?.avatar_url ?? null}
        firmaUrl={profile?.firma_url ?? null}
        createdAt={profile?.created_at ?? ''}
        approvedAt={profile?.approved_at ?? null}
        completedCount={completedCount}
        inProgressCount={inProgressCount}
        notStartedCount={notStartedCount}
        certsCount={certsCount}
        totalCreated={totalCreated}
        capacitatedWorkers={capacitatedWorkers}
        approvalRate={approvalRate}
        totalCerts={totalCerts}
        adminDaysRemaining={adminDays?.remainingDays}
        adminDaysQuota={adminDays?.quota}
        adminDaysUsed={adminDays?.usedDays}
        adminDaysPending={adminDays?.pendingDays}
      />

      <AccessibilityPanel initial={prefs as any} />

      <div className="card card-pad fila" style={{ gap: 14, flexWrap: 'wrap' }}>
        <span
          aria-hidden="true"
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--ambar-50)',
            color: 'var(--ambar-700)',
          }}
        >
          <Icono n="alerta" s={22} />
        </span>
        <div className="crece" style={{ minWidth: 200 }}>
          <h2 style={{ fontSize: 16.5 }}>¿Algo no funciona?</h2>
          <p className="texto-s silencio-3">Repórtalo y sigue el estado de tu ticket.</p>
        </div>
        <Link href="/soporte" className="btn btn-secondary btn-sm">Ir a soporte</Link>
      </div>

      <ActivarNotificaciones />
    </div>
  )
}