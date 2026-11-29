// ==========================================
// CÓDIGO PARA: src/app/(dashboard)/inicio/page.tsx
// (Migración de Supabase a AWS API Gateway con kimunko.ts)
// ==========================================

import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { api } from '@/lib/api/kimunko'
import { filterCoursesByWorkerAreas } from '@/lib/utils'
import { DeadlineCalendar } from '@/components/alumco/curso/DeadlineCalendar'
import { SolicitarDiasModal } from '@/components/alumco/dias/SolicitarDiasModal'
import { getMyAdminDaysSummary } from '@/lib/actions/admin-days'
import WelcomeModal from '@/components/alumco/shared/WelcomeModal'
import { CompactEventCard } from '@/components/alumco/eventos/CompactEventCard'
import { EventNotificationModal } from '@/components/alumco/eventos/EventNotificationModal'
import { getProximoEventoResumen } from '@/lib/eventos/proximoEvento'
import { Anillo, Onda, Icono } from '@/components/alumco/ds'
import { type EstacionCurso, type EstadoCurso } from '@/components/alumco/curso/CauceCursos'
import { RecorridoCapas } from '@/components/alumco/curso/RecorridoCapas'

export const metadata: Metadata = { title: 'Inicio' }

interface Perfil {
  id: string
  full_name: string
  sede: string
  area_trabajo: string[] | string | null
  onboarding_completed: boolean | null
}

interface CursoApi {
  id: string
  title: string
  deadline: string | null
  deadline_description: string | null
  is_published: boolean
  target_areas: string | string[] | null
  modules?: { id: string }[]
}

interface CourseProgressApi {
  course_id: string
  completed_modules: string[] | string | null
  is_completed: boolean
}

export default async function InicioPage() {
  let profile: Perfil | null = null
  let courses: CursoApi[] = []
  let progressData: CourseProgressApi[] = []
  let allModules: { course_id: string }[] = []

  try {
    const [profRes, courRes, progRes] = await Promise.all([
      api.get<Perfil>('/perfil').catch(() => null),
      api.get<CursoApi[]>('/cursos').catch(() => []),
      api.get<CourseProgressApi[]>('/cursos/progreso').catch(() => []),
    ])

    profile = profRes
    courses = courRes || []
    progressData = progRes || []

    courses.forEach((c) => {
      if ((c as any).modules) {
        (c as any).modules.forEach((m: any) => allModules.push({ course_id: c.id }))
      }
    })
  } catch (err) {
    console.error('Error al cargar datos del dashboard de inicio:', err)
  }

  const rawAreas = profile?.area_trabajo
  const workerAreas: string[] = Array.isArray(rawAreas)
    ? rawAreas
    : typeof rawAreas === 'string'
    ? JSON.parse(rawAreas || '[]')
    : []

  const filteredCourses: any[] = filterCoursesByWorkerAreas(
    courses.map((c) => ({
      ...c,
      target_areas: c.target_areas ?? [],
    })) as any,
    workerAreas
  ) as any[]

  const courseIdSet = new Set(filteredCourses.map((c) => c.id))
  const totalModulesByCourse = new Map<string, number>()

  allModules.forEach((m) => {
    if (courseIdSet.has(m.course_id)) {
      totalModulesByCourse.set(m.course_id, (totalModulesByCourse.get(m.course_id) || 0) + 1)
    }
  })

  const coursesWithStatus = filteredCourses.map((course) => {
    const progress = progressData.find((p) => p.course_id === course.id)
    const rawCompleted = progress?.completed_modules
    const completedArr: string[] = Array.isArray(rawCompleted)
      ? rawCompleted
      : typeof rawCompleted === 'string'
      ? JSON.parse(rawCompleted || '[]')
      : []

    const completed = completedArr.length
    const totalModules = totalModulesByCourse.get(course.id) || ((course as any).modules?.length ?? 0)
    const progressPct = Math.round((completed / (totalModules || 1)) * 100)

    let status: 'completed' | 'in_progress' | 'not_started' = 'not_started'
    if (progress?.is_completed) status = 'completed'
    else if (completed > 0) status = 'in_progress'

    const completedModules = status === 'completed' ? totalModules : Math.min(completed, totalModules)

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    let deadlineStatus: 'overdue' | 'soon' | 'ok' | null = null

    if (course.deadline && status !== 'completed') {
      const deadline = new Date(course.deadline)
      deadline.setHours(0, 0, 0, 0)
      const daysLeft = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

      if (daysLeft < 0) deadlineStatus = 'overdue'
      else if (daysLeft <= 7) deadlineStatus = 'soon'
      else deadlineStatus = 'ok'
    }

    return { ...course, status, progressPct, deadlineStatus, completedModules, totalModules }
  })

  const totalCourses = coursesWithStatus.length
  const completedCount = coursesWithStatus.filter((c) => c.status === 'completed').length

  const totalModulesAll = coursesWithStatus.reduce((acc, c) => acc + c.totalModules, 0)
  const completedModulesAll = coursesWithStatus.reduce((acc, c) => acc + c.completedModules, 0)
  const cumulativeProgress =
    totalModulesAll > 0 ? Math.round((completedModulesAll / totalModulesAll) * 100) : 0

  const firstName = profile?.full_name?.split(' ')[0] ?? 'Bienvenido'
  const showWelcome = profile?.onboarding_completed === false

  const estadoCurso = (s: 'completed' | 'in_progress' | 'not_started'): EstadoCurso =>
    s === 'completed' ? 'completado' : s === 'in_progress' ? 'en-curso' : 'pendiente'

  const continuar =
    coursesWithStatus.find((c) => c.status === 'in_progress') ??
    coursesWithStatus.find((c) => c.status === 'not_started')

  const estaciones: EstacionCurso[] = coursesWithStatus.map((c) => ({
    id: c.id,
    titulo: c.title,
    href: `/cursos/${c.id}`,
    estado: estadoCurso(c.status),
    progreso: c.progressPct,
    modulos: totalModulesByCourse.get(c.id) ?? 0,
    esActual: c.id === continuar?.id,
    deadlineStatus: c.deadlineStatus,
  }))

  const alertCourse =
    coursesWithStatus.find((c) => c.deadlineStatus === 'overdue') ??
    coursesWithStatus.find((c) => c.deadlineStatus === 'soon')

  const fechaHoy = new Date().toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const adminDays = await getMyAdminDaysSummary().catch(() => null)
  const evento = await getProximoEventoResumen(false).catch(() => null)
  const userId = profile?.id || 'invitado'

  return (
    <div className="col" style={{ gap: 26 }} data-screen-label="Trabajador · Inicio">
      {showWelcome && (
        <WelcomeModal
          fullName={profile?.full_name ?? ''}
          areas={Array.isArray(profile?.area_trabajo) ? profile.area_trabajo : []}
          sede={profile?.sede ?? 'sede_1'}
        />
      )}

      {evento && <EventNotificationModal evento={evento} userId={userId} />}

      <div className="entra">
        <span className="t-eyebrow">
          <span aria-hidden="true">◆</span> {fechaHoy}
        </span>
        <h1 className="t-display" style={{ marginTop: 8 }}>
          Hola {firstName},<br />
          sigamos <em>aprendiendo</em>.
        </h1>
        <p className="silencio" style={{ marginTop: 8, fontSize: 16.5 }}>
          Llevas {completedCount} de {totalCourses} cursos al día.{' '}
          {completedCount === totalCourses && totalCourses > 0
            ? '¡Excelente trabajo!'
            : '¡Buen trabajo!'}
        </p>
      </div>

      {(continuar || evento) && (
        <div className="flex flex-col lg:flex-row gap-4 lg:items-stretch entra entra-1">
          {continuar && (
            <div
              className="card bloque-marca flex-1 min-w-0"
              style={{
                background: 'var(--grad-marca)',
                border: 'none',
                color: '#fff',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              <div style={{ padding: '30px 32px 20px', position: 'relative', zIndex: 1 }}>
                <div className="fila" style={{ gap: 24, flexWrap: 'wrap' }}>
                  <div className="crece" style={{ minWidth: 260 }}>
                    <span className="t-eyebrow">Continúa donde quedaste</span>
                    <h2 className="t-display" style={{ fontSize: 27, color: '#fff', margin: '10px 0 8px' }}>
                      {continuar.title}
                    </h2>
                    <p className="texto-s" style={{ color: 'rgba(255,255,255,0.72)', marginBottom: 18 }}>
                      {continuar.progressPct > 0
                        ? `Vas en el ${continuar.progressPct}% del curso`
                        : 'Aún no comienzas este curso'}
                    </p>
                    <Link href={`/cursos/${continuar.id}`} className="btn btn-primary btn-lg">
                      <Icono n="play" s={20} />{' '}
                      {continuar.progressPct > 0 ? 'Continuar curso' : 'Comenzar curso'}
                    </Link>
                  </div>
                  <div style={{ alignSelf: 'center' }}>
                    <Anillo pct={cumulativeProgress} s={104} grosor={10} etiqueta={`${cumulativeProgress}%`} />
                  </div>
                </div>
              </div>
              <Onda alto={30} />
            </div>
          )}
          {evento && <CompactEventCard evento={evento} />}
        </div>
      )}

      {estaciones.length > 0 && (
        <div className="card card-pad entra entra-2 col" style={{ gap: 20 }}>
          <div className="fila">
            <div className="crece">
              <span className="t-eyebrow">
                <span aria-hidden="true">◆</span> Tu recorrido · {totalCourses}{' '}
                {totalCourses === 1 ? 'curso' : 'cursos'}
              </span>
              <h2 className="t-display" style={{ fontSize: 23, marginTop: 6 }}>
                Tu avance por cursos
              </h2>
            </div>
            <Link href="/cursos" className="btn btn-ghost">
              Ver todos <Icono n="chevR" s={17} />
            </Link>
          </div>
          <RecorridoCapas estaciones={estaciones} />
        </div>
      )}

      {alertCourse && (
        <div className="card entra entra-3 fila card-pad" style={{ gap: 18, flexWrap: 'wrap' }}>
          <span
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: alertCourse.deadlineStatus === 'overdue' ? 'var(--peligro-bg)' : 'var(--aviso-bg)',
              color: alertCourse.deadlineStatus === 'overdue' ? 'var(--peligro)' : 'var(--aviso)',
              flex: 'none',
            }}
          >
            <Icono n="alerta" s={24} />
          </span>
          <div className="crece" style={{ minWidth: 240 }}>
            <h3 style={{ fontSize: 16.5 }}>
              {alertCourse.deadlineStatus === 'overdue'
                ? 'Tienes un curso vencido'
                : 'Un curso vence pronto'}
              : {alertCourse.title}
            </h3>
            <p className="texto-s silencio">Complétalo a la brevedad para mantener tu certificación vigente.</p>
          </div>
          <Link href={`/cursos/${alertCourse.id}`} className="btn btn-primary">
            Ir al curso
          </Link>
        </div>
      )}

      <div className="card card-pad entra entra-4 col" style={{ gap: 16 }}>
        <div className="cabecera-seccion">
          <h2 style={{ fontSize: 16.5 }}>Plazos de cursos</h2>
          <div className="cabecera-seccion-acciones">
            {adminDays && (
              <SolicitarDiasModal
                remainingDays={adminDays.remainingDays}
                quota={adminDays.quota}
                hasOverdue={adminDays.overdueCourses.length > 0}
                triggerLabel="Solicitar días administrativos"
              />
            )}
            <Link href="/cursos" className="btn btn-ghost btn-sm">
              Ver todos <Icono n="chevR" s={16} />
            </Link>
          </div>
        </div>
        <DeadlineCalendar
          courses={coursesWithStatus.filter(
            (c): c is typeof c & { deadline: string } => c.deadline !== null
          )}
        />
      </div>
    </div>
  )
}