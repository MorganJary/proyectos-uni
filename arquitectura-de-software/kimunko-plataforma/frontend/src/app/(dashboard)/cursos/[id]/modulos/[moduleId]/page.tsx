// ==========================================
// CÓDIGO PARA: src/app/(dashboard)/cursos/[id]/modulos/[moduleId]/page.tsx
// (Migración de Supabase a AWS API Gateway con kimunko.ts)
// ==========================================

import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api/kimunko'
import { VideoPlayer } from '@/components/alumco/curso/VideoPlayer'
import { PdfViewer } from '@/components/alumco/curso/PdfViewer'
import { ModuleIndex } from '@/components/alumco/curso/ModuleIndex'
import { TextoModulo } from '@/components/alumco/curso/TextoModulo'
import type { Module, Course, CourseProgress } from '@/lib/types/database'
import { filterCoursesByWorkerAreas, isModuleUnlocked } from '@/lib/utils'
import { Badge, Icono } from '@/components/alumco/ds'

interface ModulePageProps {
  params: Promise<{
    id: string
    moduleId: string
  }>
}

export async function generateMetadata({ params }: ModulePageProps): Promise<Metadata> {
  const { id: courseId, moduleId } = await params
  try {
    const course = await api.get<Course>(`/cursos/${courseId}`).catch(() => null)
    const moduleItem = (course as any)?.modules?.find((m: any) => m.id === moduleId)
    return {
      title: moduleItem?.title
        ? `${moduleItem.title} | ${course?.title || 'Curso'}`
        : 'Módulo',
    }
  } catch {
    return { title: 'Módulo' }
  }
}

export default async function ModulePage({ params }: ModulePageProps) {
  const { id: courseId, moduleId } = await params

  let course: Course | null = null
  let accessProfile: { area_trabajo: string | string[] | null; role: string } | null = null
  let moduleItem: Module | null = null
  let modules: Module[] = []
  let progress: CourseProgress | null = null

  try {
    const [cRes, pRes, progRes] = await Promise.all([
      api.get<Course>(`/cursos/${courseId}`).catch(() => null),
      api.get<{ area_trabajo: string | string[] | null; role: string }>('/perfil').catch(() => null),
      api.get<CourseProgress>(`/cursos/${courseId}/progreso`).catch(() => null),
    ])

    course = cRes
    accessProfile = pRes
    progress = progRes

    if (course && (course as any).modules) {
      modules = (course as any).modules as unknown as Module[]
      moduleItem = modules.find((m) => m.id === moduleId) || null
    }
  } catch (err) {
    console.error('Error al cargar módulo:', err)
  }

  if (!course) {
    notFound()
  }

  if (accessProfile?.role === 'trabajador') {
    const rawAreas = accessProfile.area_trabajo
    const workerAreas: string[] = Array.isArray(rawAreas)
      ? rawAreas
      : typeof rawAreas === 'string'
      ? JSON.parse(rawAreas || '[]')
      : []

    const targetAreas = (course as any)?.target_areas ?? []
    const hasAccess =
      filterCoursesByWorkerAreas(
        [{ target_areas: targetAreas } as any],
        workerAreas
      ).length > 0

    if (!hasAccess) {
      return (
        <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-[var(--arena-100)] flex items-center justify-center mx-auto">
            <svg aria-hidden="true" className="h-8 w-8 text-[var(--tinta-3)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            </svg>
          </div>
          <h2 className="t-display" style={{ fontSize: 22 }}>Acceso no permitido</h2>
          <p className="silencio">
            Este módulo pertenece a un curso que no está asignado a tu área de trabajo.
            Contacta a tu administrador si crees que es un error.
          </p>
          <Link href="/cursos" className="btn btn-primary">
            <Icono n="flechaIzq" s={18} /> Volver a mis cursos
          </Link>
        </div>
      )
    }
  }

  if (!moduleItem) {
    notFound()
  }

  if (moduleItem.content_type === 'quiz') {
    redirect(`/cursos/${courseId}/modulos/${moduleId}/quiz`)
  }

  const rawCompleted = progress?.completed_modules
  const completedModuleIds: string[] = Array.isArray(rawCompleted)
    ? rawCompleted
    : typeof rawCompleted === 'string'
    ? JSON.parse(rawCompleted || '[]')
    : []

  const isModuleCompleted = completedModuleIds.includes(moduleId)
  const currentIndex = modules.findIndex((m) => m.id === moduleId)
  const prevModule = currentIndex > 0 ? modules[currentIndex - 1] : null
  const nextModule = currentIndex < modules.length - 1 ? modules[currentIndex + 1] : null

  const canAccess = isModuleUnlocked(modules, completedModuleIds, moduleId)

  if (!canAccess) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
          <Link href="/cursos" className="text-[var(--tinta-3)] hover:text-[var(--ambar-700)] transition-colors">
            Mis cursos
          </Link>
          <span className="text-[var(--tinta-3)]">›</span>
          <Link href={`/cursos/${courseId}`} className="text-[var(--tinta-3)] hover:text-[var(--ambar-700)] transition-colors truncate">
            {course.title}
          </Link>
          <span className="text-[var(--tinta-3)]">›</span>
          <span className="text-[var(--tinta)] font-medium">Módulo bloqueado</span>
        </nav>
        <div className="card p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-[var(--arena-100)] flex items-center justify-center">
            <svg aria-hidden="true" className="w-8 h-8 text-[var(--tinta-3)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[var(--tinta)] mb-2">Módulo bloqueado</h2>
          <p className="text-[var(--tinta-3)] max-w-md mx-auto mb-6">
            Debes completar el módulo anterior para acceder a este contenido.
          </p>
          <Link href={`/cursos/${courseId}`} className="btn btn-primary">
            <Icono n="flechaIzq" s={17} /> Volver al curso
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        <div className="md:col-span-2 space-y-5">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm overflow-x-auto whitespace-nowrap">
            <Link href="/cursos" className="text-[var(--tinta-3)] hover:text-[var(--ambar-700)] transition-colors shrink-0">
              Mis cursos
            </Link>
            <span className="text-[var(--tinta-3)] shrink-0">›</span>
            <Link href={`/cursos/${courseId}`} className="text-[var(--tinta-3)] hover:text-[var(--ambar-700)] transition-colors shrink-0 max-w-[120px] truncate">
              {course.title}
            </Link>
            <span className="text-[var(--tinta-3)] shrink-0">›</span>
            <span className="text-[var(--tinta)] font-medium shrink-0 max-w-[140px] truncate">{moduleItem.title}</span>
          </nav>

          <div className="card p-5">
            <div className="fila" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <Badge tono="neutro" punto={false}>Módulo {currentIndex + 1}</Badge>
              <ContentTypeBadge type={moduleItem.content_type} />
              {moduleItem.is_required && <Badge tono="peligro" punto={false}>Obligatorio</Badge>}
            </div>
            <h1 className="t-display" style={{ fontSize: 22 }}>{moduleItem.title}</h1>
            {moduleItem.description && (
              <p className="silencio texto-s" style={{ marginTop: 8, lineHeight: 1.5 }}>{moduleItem.description}</p>
            )}
          </div>

          <div className="card overflow-hidden">
            {moduleItem.content_type === 'video' && (
              <div className="p-4 md:p-6">
                <VideoPlayer
                  videoUrl={moduleItem.content_url}
                  moduleId={moduleId}
                  courseId={courseId}
                  isCompleted={isModuleCompleted}
                  moduleTitle={moduleItem.title}
                />
              </div>
            )}
            {(moduleItem.content_type === 'pdf' || moduleItem.content_type === 'slides') && (
              <div className="p-4 md:p-6">
                <PdfViewer
                  pdfUrl={moduleItem.content_url}
                  moduleId={moduleId}
                  courseId={courseId}
                  isCompleted={isModuleCompleted}
                  moduleTitle={moduleItem.title}
                />
              </div>
            )}
            {moduleItem.content_type === 'texto' && (
              <div className="p-4 md:p-6">
                <TextoModulo
                  html={moduleItem.content_html ?? ''}
                  moduleId={moduleId}
                  courseId={courseId}
                  isCompleted={isModuleCompleted}
                />
              </div>
            )}
          </div>

          <div className="fila" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            {prevModule ? (
              <Link href={`/cursos/${courseId}/modulos/${prevModule.id}`} className="btn btn-secondary">
                <Icono n="flechaIzq" s={17} />
                <span className="recorte" style={{ maxWidth: 180 }}>Anterior: {prevModule.title}</span>
              </Link>
            ) : (
              <Link href={`/cursos/${courseId}`} className="btn btn-secondary">
                <Icono n="flechaIzq" s={17} /> Volver al curso
              </Link>
            )}

            {nextModule ? (
              <Link href={`/cursos/${courseId}/modulos/${nextModule.id}`} className="btn btn-primary">
                <span className="recorte" style={{ maxWidth: 180 }}>Siguiente: {nextModule.title}</span>
                <Icono n="chevR" s={17} />
              </Link>
            ) : isModuleCompleted ? (
              <Link href={`/cursos/${courseId}`} className="btn btn-primary" style={{ background: 'var(--ok)', color: '#fff' }}>
                <Icono n="check" s={17} /> Completar curso
              </Link>
            ) : (
              <Link href={`/cursos/${courseId}`} className="btn btn-secondary">
                <Icono n="flechaIzq" s={17} /> Volver al curso
              </Link>
            )}
          </div>
        </div>

        <div className="hidden md:flex flex-col gap-5">
          <ModuleIndex
            modules={modules}
            currentModuleId={moduleId}
            completedModuleIds={completedModuleIds}
            courseId={courseId}
          />

          <div className="card p-5">
            <h4 className="font-bold text-[var(--tinta)] text-sm mb-4">Sobre este curso</h4>
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-sm text-[var(--tinta-3)]">
                <div className="w-7 h-7 rounded-lg bg-[var(--ambar-50)] flex items-center justify-center shrink-0">
                  <svg aria-hidden="true" className="w-4 h-4 text-[var(--ambar-700)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <span><strong className="text-[var(--tinta)]">{modules.length}</strong> módulos en total</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-[var(--tinta-3)]">
                <div className="w-7 h-7 rounded-lg bg-[var(--ok-bg,#EDFAF3)] flex items-center justify-center shrink-0">
                  <svg aria-hidden="true" className="w-4 h-4 text-[var(--ok)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="20,6 9,17 4,12" />
                  </svg>
                </div>
                <span><strong className="text-[var(--tinta)]">{completedModuleIds.length}</strong> completados</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: 'var(--grad-oliva)' }}>
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <svg className="h-5 w-5 text-[var(--oliva-clara)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
                <h4 className="text-white font-semibold text-sm">¿Necesitas ayuda?</h4>
              </div>
              <p className="text-white/70 text-xs leading-relaxed mb-4">
                Reporta un problema con este módulo y queda registrado con su estado.
              </p>
              <Link
                href="/soporte"
                className="w-full py-2.5 bg-[var(--oliva-clara)] hover:opacity-90 text-[var(--oliva-950)] font-bold rounded-lg text-sm transition-opacity flex items-center justify-center gap-2 min-h-[44px]"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                </svg>
                Reportar un problema
              </Link>
            </div>
            <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-[var(--blanco)]/5" aria-hidden="true"/>
            <div className="absolute -right-2 -top-4 h-16 w-16 rounded-full bg-[var(--blanco)]/5" aria-hidden="true"/>
          </div>
        </div>
      </div>
    </div>
  )
}

function ContentTypeBadge({ type }: { type: string }) {
  const config: Record<string, { label: string; tono: 'peligro' | 'info' | 'aviso' | 'neutro' }> = {
    video: { label: 'Video', tono: 'peligro' },
    pdf: { label: 'PDF', tono: 'info' },
    slides: { label: 'Presentación', tono: 'info' },
    quiz: { label: 'Evaluación', tono: 'aviso' },
    texto: { label: 'Lectura', tono: 'neutro' },
  }
  const { label, tono } = config[type] || { label: type, tono: 'neutro' as const }
  return <Badge tono={tono} punto={false}>{label}</Badge>
}