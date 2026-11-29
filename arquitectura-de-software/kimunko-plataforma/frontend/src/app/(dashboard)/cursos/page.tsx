import type { Metadata } from 'next'
import Link from 'next/link'
import { api } from '@/lib/api/kimunko'
import { Vacio } from '@/components/alumco/ds'
import { CursoCardTrab, type EstadoCurso } from '@/components/alumco/curso/CursoCardTrab'

export const metadata: Metadata = { title: 'Mis cursos' }

interface CourseWithProgress {
  id: string
  title: string
  description: string | null
  thumbnail_url: string | null
  target_areas: string[]
  total_modules: number
  completed_modules: number
  status: 'completed' | 'in_progress' | 'not_started'
  progress: number
}

export default async function CursosPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const { filter = 'todos' } = await searchParams

  let coursesWithProgress: CourseWithProgress[] = []
  let errorMensaje = ''

  try {
    // Reemplaza las 4 consultas paralelas de Supabase por una sola llamada a la API de AWS
    const rawCourses = await api.get<any[]>('/cursos')

    coursesWithProgress = (rawCourses || []).map((c) => {
      const completed = c.completed_modules ?? c.completedModules ?? 0
      const total = c.total_modules ?? c.totalModules ?? 1
      const progressPct = c.progress ?? (total > 0 ? Math.round((completed / total) * 100) : 0)

      let status: 'completed' | 'in_progress' | 'not_started' = c.status || 'not_started'
      if (!c.status) {
        if (c.is_completed || c.isCompleted || progressPct === 100) status = 'completed'
        else if (completed > 0) status = 'in_progress'
      }

      return {
        id: c.id,
        title: c.title || c.titulo || '',
        description: c.description || c.descripcion || null,
        thumbnail_url: c.thumbnail_url || c.thumbnailUrl || null,
        target_areas: c.target_areas || c.targetAreas || [],
        completed_modules: completed,
        total_modules: total,
        status,
        progress: progressPct,
      }
    })
  } catch (err: any) {
    console.error('Error al obtener catálogo de cursos:', err)
    errorMensaje = err.message || 'No se pudieron cargar los cursos en este momento.'
  }

  const inProgressCount = coursesWithProgress.filter((c) => c.status === 'in_progress').length
  const completedCount = coursesWithProgress.filter((c) => c.status === 'completed').length
  const notStartedCount = coursesWithProgress.filter((c) => c.status === 'not_started').length

  const filteredCourses =
    filter === 'progreso'
      ? coursesWithProgress.filter((c) => c.status === 'in_progress')
      : filter === 'completados'
      ? coursesWithProgress.filter((c) => c.status === 'completed')
      : filter === 'sin_iniciar'
      ? coursesWithProgress.filter((c) => c.status === 'not_started')
      : coursesWithProgress

  const tabs = [
    { key: 'todos', label: 'Todos', count: coursesWithProgress.length },
    { key: 'progreso', label: 'En progreso', count: inProgressCount },
    { key: 'completados', label: 'Completados', count: completedCount },
    { key: 'sin_iniciar', label: 'Sin iniciar', count: notStartedCount },
  ]

  const estadoCurso = (s: 'completed' | 'in_progress' | 'not_started'): EstadoCurso =>
    s === 'completed' ? 'completado' : s === 'in_progress' ? 'en-curso' : 'pendiente'

  return (
    <div className="col" style={{ gap: 22 }} data-screen-label="Trabajador · Catálogo">
      <div className="entra">
        <h1 className="t-display" style={{ fontSize: 32 }}>
          Mis cursos
        </h1>
        <p className="silencio" style={{ marginTop: 6, fontSize: 16 }}>
          Cursos asignados a tu área de trabajo.
        </p>
      </div>

      {/* Manejo de errores accesible (WCAG 2.2 AA / Tarea F5) */}
      {errorMensaje && (
        <div
          role="alert"
          aria-live="assertive"
          className="card"
          style={{ padding: 16, borderColor: 'var(--red, #ef4444)', color: 'var(--red, #ef4444)' }}
        >
          <p style={{ fontWeight: 600 }}>Error al cargar datos</p>
          <p style={{ fontSize: 14 }}>{errorMensaje}</p>
        </div>
      )}

      {/* Pestañas de Filtros con contadores */}
      <div className="chips entra entra-1">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/cursos?filter=${t.key}`}
            className={'chip' + (filter === t.key ? ' activo' : '')}
          >
            {t.label} <span className="conteo">{t.count}</span>
          </Link>
        ))}
      </div>

      {/* Estado Vacío o Grid de Tarjetas */}
      {filteredCourses.length === 0 && !errorMensaje ? (
        <div className="card">
          <Vacio
            icono="cursos"
            titulo="No hay cursos en esta categoría"
            texto="Explora los demás filtros para ver tus cursos asignados."
          />
        </div>
      ) : (
        <div
          className="entra entra-2"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 18,
          }}
        >
          {filteredCourses.map((course) => (
            <CursoCardTrab
              key={course.id}
              titulo={course.title}
              href={`/cursos/${course.id}`}
              estado={estadoCurso(course.status)}
              progreso={course.progress}
              meta={`${course.completed_modules} de ${course.total_modules} módulos`}
              thumbnailUrl={course.thumbnail_url}
              targetAreas={course.target_areas ?? []}
            />
          ))}
        </div>
      )}
    </div>
  )
}