// ==========================================
// CÓDIGO PARA: src/app/(dashboard)/cursos/[id]/modulos/[moduleId]/quiz/page.tsx
// (Migración de Supabase a AWS API Gateway con kimunko.ts)
// ==========================================

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api/kimunko'
import QuizClient from './QuizClient'
import { filterCoursesByWorkerAreas, isModuleUnlocked } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const revalidate = 0

interface QuizPageProps {
  params: Promise<{
    id: string
    moduleId: string
  }>
}

export async function generateMetadata({ params }: QuizPageProps): Promise<Metadata> {
  const { id: courseId, moduleId } = await params
  try {
    const course = await api.get<any>(`/cursos/${courseId}`).catch(() => null)
    const moduleItem = (course as any)?.modules?.find((m: any) => m.id === moduleId)
    return {
      title: moduleItem?.title
        ? `${moduleItem.title} | ${course?.title || 'Curso'}`
        : 'Evaluación',
    }
  } catch {
    return { title: 'Evaluación' }
  }
}

export default async function QuizPage({ params }: QuizPageProps) {
  const { id: courseId, moduleId } = await params

  let courseAccess: any = null
  let quizProfile: any = null
  let quiz: any = null
  let modules: any[] = []
  let progress: any = null
  let questions: any[] = []

  try {
    const [cRes, pRes, qRes, progRes] = await Promise.all([
      api.get<any>(`/cursos/${courseId}`).catch(() => null),
      api.get<any>('/perfil').catch(() => null),
      api.get<any>(`/quizzes/${moduleId}`).catch(() => null),
      api.get<any>(`/cursos/${courseId}/progreso`).catch(() => null),
    ])

    courseAccess = cRes
    quizProfile = pRes
    quiz = qRes || ((cRes as any)?.modules?.find((m: any) => m.id === moduleId)?.quiz ?? null)
    progress = progRes

    if (cRes && (cRes as any).modules) {
      modules = (cRes as any).modules
    }

    if (quiz && quiz.questions) {
      questions = quiz.questions
    } else if (quiz && quiz.id) {
      questions = await api.get<any[]>(`/quizzes/${quiz.id}/preguntas`).catch(() => [])
    }
  } catch (err) {
    console.error('Error al obtener datos del quiz:', err)
  }

  if (!courseAccess) notFound()

  if (quizProfile?.role === 'trabajador') {
    const targetAreas = (courseAccess as any)?.target_areas ?? []
    const workerAreas = quizProfile.area_trabajo ?? []

    const hasAccess =
      filterCoursesByWorkerAreas(
        [{ target_areas: targetAreas } as any],
        Array.isArray(workerAreas) ? workerAreas : [workerAreas]
      ).length > 0

    if (!hasAccess) {
      return (
        <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-[var(--arena-100)] flex items-center justify-center mx-auto">
            <svg aria-hidden="true" className="h-8 w-8 text-[var(--tinta-3)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            </svg>
          </div>
          <h1 className="text-xl font-bold text-[var(--tinta)]">Acceso no permitido</h1>
          <p className="text-[var(--tinta-3)]">
            Esta evaluación pertenece a un curso que no está asignado a tu área de trabajo.
          </p>
          <Link
            href="/cursos"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--ambar)] text-[#0f172a] rounded-lg font-semibold text-sm hover:bg-[var(--ambar-600)] transition-colors"
          >
            <span aria-hidden="true">←</span> Volver a mis cursos
          </Link>
        </div>
      )
    }
  }

  if (!quiz) {
    notFound()
  }

  const rawCompleted = progress?.completed_modules
  const completedModuleIds: string[] = Array.isArray(rawCompleted)
    ? rawCompleted
    : typeof rawCompleted === 'string'
    ? JSON.parse(rawCompleted || '[]')
    : []

  if (
    quizProfile?.role === 'trabajador' &&
    !isModuleUnlocked(modules, completedModuleIds, moduleId)
  ) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
        <div className="h-16 w-16 rounded-2xl bg-[var(--arena-100)] flex items-center justify-center mx-auto">
          <svg aria-hidden="true" className="h-8 w-8 text-[var(--tinta-3)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-[var(--tinta)]">Evaluación bloqueada</h1>
        <p className="text-[var(--tinta-3)]">
          Necesitas completar los módulos anteriores antes de rendir esta evaluación.
        </p>
        <Link
          href={`/cursos/${courseId}`}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--ambar)] text-[#0f172a] rounded-lg font-semibold text-sm hover:bg-[var(--ambar-600)] transition-colors"
        >
          <span aria-hidden="true">←</span> Volver al curso
        </Link>
      </div>
    )
  }

  const moduleIds = modules.map((m) => m.id)
  const currentIndex = moduleIds.indexOf(moduleId)
  const nextModuleId = currentIndex < moduleIds.length - 1 ? moduleIds[currentIndex + 1] : null

  return (
    <QuizClient
      courseId={courseId}
      moduleId={moduleId}
      nextModuleId={nextModuleId}
      quizId={quiz.id}
      passingScore={quiz.passing_score ?? quiz.puntajeMinimo ?? 70}
      maxAttempts={quiz.max_attempts ?? quiz.maxIntentos ?? 3}
      questions={questions || []}
    />
  )
}