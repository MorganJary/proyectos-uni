// ==========================================
// CÓDIGO REFRACTORIZADO PARA:
// src/app/(dashboard)/cursos/[id]/page.tsx
// (Conserva 100% la UI de KimünKo, reemplaza Supabase por AWS API Gateway)
// ==========================================

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { api } from '@/lib/api/kimunko'
import { computeModuleGates, filterCoursesByWorkerAreas, type ModuleGate } from '@/lib/utils'
import { CertificateBadge } from '@/components/alumco/certificado/CertificateBadge'
import Link from 'next/link'
import type { ContentType, Module } from '@/lib/types/database'
import { Badge, BadgeEstado, Progreso, Icono, type IconoNombre } from '@/components/alumco/ds'
import { DibujoGota } from '@/components/alumco/curso/DibujoGota'
import { CourseFeedbackForm } from '@/components/alumco/curso/CourseFeedbackForm'
import { getMyCourseFeedbackAction } from '@/lib/actions/feedback'

export const dynamic = 'force-dynamic'
export const revalidate = 0

interface CourseDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: CourseDetailPageProps): Promise<Metadata> {
  const { id } = await params
  try {
    const course = await api.get<{ title?: string; titulo?: string }>(`/cursos/${id}`)
    return { title: course?.titulo || course?.title || 'Curso' }
  } catch {
    return { title: 'Curso' }
  }
}

export default async function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { id } = await params
  let course: any = null
  let profile: any = null
  let modules: Module[] = []
  let progress: { completed_modules: string[]; is_completed: boolean } | null = null
  let certificate: { id: string; issued_at: string; pdf_url: string | null } | null = null
  let errorMensaje = ''

  try {
    // 1. Obtener datos unificados desde API Gateway (AWS Serverless)
    const [courseData, profileData, progressData, certsData] = await Promise.all([
      api.get<any>(`/cursos/${id}`).catch(() => null),
      api.get<any>('/perfil').catch(() => null),
      api.get<any>(`/cursos/${id}/progreso`).catch(() => null),
      api.get<any[]>('/certificados/mios').catch(() => []),
    ])

    if (!courseData) {
      notFound()
    }

    course = {
      id: courseData.id,
      title: courseData.titulo || courseData.title,
      description: courseData.descripcion || courseData.description,
      thumbnail_url: courseData.bannerKey || courseData.thumbnail_url || null,
      target_areas: courseData.areas || courseData.target_areas || [],
      deadline: courseData.deadline || null,
    }

    profile = profileData ? {
      full_name: profileData.nombre || profileData.full_name,
      area_trabajo: profileData.areas || profileData.area_trabajo || [],
      role: profileData.rol || profileData.role || 'trabajador',
    } : null

    // Adaptar módulos (embebidos en la respuesta del curso)
    const rawModules = courseData.modulos || courseData.modules || []
    modules = rawModules.map((m: any, idx: number) => ({
      id: m.id,
      course_id: id,
      title: m.titulo || m.title,
      content_type: (m.tipo || m.content_type || 'texto') as ContentType,
      duration_mins: m.duracionMins || m.duration_mins || null,
      order_index: m.order_index ?? idx,
    }))

    progress = progressData ? {
      completed_modules: progressData.modulosCompletados || progressData.completed_modules || [],
      is_completed: progressData.completado ?? progressData.is_completed ?? false,
    } : null

    if (Array.isArray(certsData)) {
      const match = certsData.find((c: any) => c.cursoId === id || c.course_id === id)
      if (match) {
        certificate = {
          id: match.id || match.folio,
          issued_at: match.fechaEmision || match.issued_at,
          pdf_url: match.pdfUrl || match.pdf_url || null,
        }
      }
    }
  } catch (err: any) {
    console.error('Error al cargar detalle del curso:', err)
    errorMensaje = err.message || 'No se pudo cargar la información del curso.'
  }

  if (!course && !errorMensaje) {
    notFound()
  }

  // Validación de acceso por área para rol trabajador
  if (profile?.role === 'trabajador' && course) {
    const workerAreas = profile.area_trabajo ?? []
    const hasAccess = filterCoursesByWorkerAreas(
      [{ ...course, target_areas: course.target_areas ?? [] }] as any,
      workerAreas
    ).length > 0

    if (!hasAccess) {
      return (
        <div className="col" style={{ maxWidth: 560, margin: '0 auto', padding: '64px 0', alignItems: 'center', textAlign: 'center', gap: 12 }}>
          <div className="vacio-icono"><Icono n="alerta" s={30} /></div>
          <h2 className="t-display" style={{ fontSize: 24 }}>Curso no disponible</h2>
          <p className="silencio">
            Este curso no está asignado a tu área de trabajo. Contacta a tu administrador si crees que es un error.
          </p>
          <Link href="/cursos" className="btn btn-primary" style={{ marginTop: 8 }}>
            <Icono n="flechaIzq" s={18} /> Volver a mis cursos
          </Link>
        </div>
      )
    }
  }

  const completedModuleIds = progress?.completed_modules || []
  const totalModules = modules?.length || 0
  const completedModules = completedModuleIds.length
  const courseProgress = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0
  const isCourseCompleted = progress?.is_completed || false
  const estadoCurso = isCourseCompleted ? 'completado' : courseProgress > 0 ? 'en-curso' : 'pendiente'

  const miFeedback = isCourseCompleted ? await getMyCourseFeedbackAction(id).catch(() => null) : null
  const gates = computeModuleGates(modules ?? [], completedModuleIds)
  const nextModule = (modules ?? []).find((m) => gates.get(m.id) === 'disponible')

  return (
    <div className="col" style={{ gap: 22 }} data-screen-label="Trabajador · Detalle de curso">
      <Link href="/cursos" className="btn btn-ghost entra" style={{ alignSelf: 'flex-start', marginLeft: -12 }}>
        <Icono n="flechaIzq" s={18} /> Volver a mis cursos
      </Link>

      {/* Manejo de error accesible (WCAG 2.2 AA / Tarea F5) */}
      {errorMensaje && (
        <div role="alert" aria-live="assertive" className="p-4 border border-red-500/50 bg-red-500/10 text-red-600 rounded-lg">
          <p className="font-medium">Error al cargar datos</p>
          <p className="text-sm">{errorMensaje}</p>
        </div>
      )}

      {/* Encabezado del curso · la gota se traza con tu avance */}
      <div
        className="card entra entra-1"
        style={{
          overflow: 'hidden',
          padding: 0,
          backgroundColor: 'var(--arena-100)',
          backgroundImage: 'radial-gradient(#e0d6ba 1.2px, transparent 1.2px)',
          backgroundSize: '22px 22px',
        }}
      >
        <div className="fila" style={{ gap: 40, flexWrap: 'wrap', alignItems: 'center', padding: '28px 32px' }}>
          {/* Info del curso + acción */}
          <div className="crece" style={{ minWidth: 280, flexBasis: 360 }}>
            <div className="fila" style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              <BadgeEstado estado={estadoCurso} />
              {(course?.target_areas ?? []).slice(0, 1).map((a: string) => (
                <Badge key={a} tono="info" punto={false}>{a}</Badge>
              ))}
            </div>
            <h1 className="t-display" style={{ fontSize: 30, maxWidth: 460 }}>{course?.title}</h1>
            {course?.description && (
              <p className="silencio" style={{ marginTop: 10, maxWidth: 440, fontSize: 15.5 }}>{course.description}</p>
            )}
            <div className="fila texto-s silencio" style={{ gap: 20, marginTop: 16, flexWrap: 'wrap' }}>
              <span className="fila" style={{ gap: 6 }}><Icono n="doc" s={16} />{totalModules} módulos</span>
              <span className="fila" style={{ gap: 6 }}><Icono n="check" s={16} />{completedModules} completados</span>
            </div>
            <div className="col" style={{ gap: 6, marginTop: 16, maxWidth: 360 }}>
              <div className="fila texto-s">
                <span className="crece silencio">{isCourseCompleted ? '¡Curso completado!' : 'Completa los módulos para dibujarla'}</span>
                <strong style={{ color: isCourseCompleted ? 'var(--ok)' : 'var(--ambar-700)' }}>{courseProgress}%</strong>
              </div>
              <Progreso pct={courseProgress} />
            </div>
            {nextModule ? (
              <Link href={`/cursos/${course?.id}/modulos/${nextModule.id}`} className="btn btn-primary btn-lg" style={{ marginTop: 18 }}>
                <Icono n="play" s={20} /> {courseProgress > 0 ? 'Continuar' : 'Comenzar curso'}
              </Link>
            ) : modules && modules.length > 0 ? (
              <Link href={`/cursos/${course?.id}/modulos/${modules[0].id}`} className="btn btn-secondary btn-lg" style={{ marginTop: 18 }}>
                Repasar curso
              </Link>
            ) : null}
          </div>

          {/* Dibujo grande (papel con cinta) */}
          <div className="crece" style={{ position: 'relative', minWidth: 320, flexBasis: 460, transform: 'rotate(-0.5deg)' }}>
            <div
              style={{
                background: 'var(--blanco)',
                border: '1px solid var(--borde)',
                borderRadius: 18,
                boxShadow: 'var(--sombra-2)',
                padding: '24px 26px 16px',
              }}
            >
              <DibujoGota
                avance={courseProgress}
                tinta={isCourseCompleted ? 'var(--ok)' : undefined}
                sol={isCourseCompleted ? 'var(--ok)' : undefined}
              />
              <div className="fila" style={{ gap: 12, marginTop: 12, borderTop: '1px solid var(--borde-suave)', paddingTop: 12 }}>
                <span style={{ fontFamily: 'var(--fuente-display)', fontStyle: 'italic', fontSize: 15, color: 'var(--tinta-2)' }}>
                  «La gota de Kimün»
                </span>
                <span className="crece" />
                <span style={{ fontSize: 12.5, fontWeight: 600, color: isCourseCompleted ? 'var(--ok)' : 'var(--ambar-700)' }}>
                  {courseProgress}% trazado
                </span>
              </div>
              {!isCourseCompleted && (
                <p className="texto-s silencio" style={{ marginTop: 8, fontSize: 12.5, textAlign: 'center' }}>
                  La gota se irá dibujando a medida que completes los módulos.
                </p>
              )}
            </div>
            <span aria-hidden style={{ position: 'absolute', top: -10, left: 40, width: 78, height: 22, background: 'rgba(245,166,35,0.32)', transform: 'rotate(-3deg)', borderRadius: 2 }} />
            <span aria-hidden style={{ position: 'absolute', top: -10, right: 40, width: 78, height: 22, background: 'rgba(245,166,35,0.32)', transform: 'rotate(2.5deg)', borderRadius: 2 }} />
          </div>
        </div>
      </div>

      <div className="entra entra-2 grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-5 items-start">
        {/* Contenido del curso */}
        <div className="card col" style={{ gap: 0 }}>
          <div className="fila card-pad" style={{ paddingBottom: 10 }}>
            <h2 className="t-display crece" style={{ fontSize: 21 }}>Contenido del curso</h2>
            <span className="badge badge-neutro">{totalModules} módulos</span>
          </div>
          {modules && modules.length > 0 ? (
            modules.map((module, index) => (
              <ModuleRow
                key={module.id}
                module={module}
                index={index + 1}
                estado={gates.get(module.id) ?? 'bloqueado'}
                enCurso={module.id === nextModule?.id}
              />
            ))
          ) : (
            <div className="card-pad" style={{ textAlign: 'center', padding: 40 }}>
              <p className="silencio">Este curso aún no tiene contenido disponible.</p>
            </div>
          )}
        </div>

        {/* Panel lateral */}
        <div className="col" style={{ gap: 20 }}>
          {isCourseCompleted && (
            <div className="card card-pad col" style={{ gap: 12 }}>
              <h3 style={{ fontSize: 16 }}>Tu valoración</h3>
              <CourseFeedbackForm courseId={course.id} initial={miFeedback} />
            </div>
          )}

          {isCourseCompleted && certificate && profile ? (
            <div className="card card-pad">
              <CertificateBadge certificate={certificate} courseName={course.title} workerName={profile.full_name} />
            </div>
          ) : (
            <div className="card card-pad fila" style={{ gap: 14 }}>
              <span style={{ width: 44, height: 44, borderRadius: '50%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--ambar-50)', color: 'var(--ambar-700)' }}>
                <Icono n="certificado" s={22} />
              </span>
              <p className="texto-s silencio" style={{ lineHeight: 1.45 }}>
                Al completar todos los módulos y aprobar la evaluación recibirás tu{' '}
                <strong style={{ color: 'var(--tinta)' }}>certificado con folio verificable</strong>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Module Row (didasko) ────────────────────────────────────────────────────

const TIPO_ICONO: Record<ContentType, IconoNombre> = {
  video: 'video',
  pdf: 'doc',
  slides: 'doc',
  quiz: 'quiz',
  texto: 'doc',
}

function ModuleRow({
  module,
  index,
  estado,
  enCurso,
}: {
  module: Module
  index: number
  estado: ModuleGate
  enCurso: boolean
}) {
  const completado = estado === 'completado'
  const bloqueado = estado === 'bloqueado'

  const icono: IconoNombre = completado ? 'check' : bloqueado ? 'candado' : TIPO_ICONO[module.content_type]
  const badge = completado ? 'completado' : enCurso ? 'en-curso' : estado

  const inner = (
    <>
      <span
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          flex: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: completado ? 'var(--ok-bg)' : enCurso ? 'var(--ambar-100)' : 'var(--arena-100)',
          color: completado ? 'var(--ok)' : enCurso ? 'var(--ambar-700)' : 'var(--tinta-3)',
        }}
      >
        <Icono n={icono} s={20} />
      </span>
      <div className="crece" style={{ lineHeight: 1.35, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 15.5, color: 'var(--tinta)' }}>
          {index}. {module.title}
        </div>
        <div className="texto-s silencio-3">
          {bloqueado ? 'Completa el módulo anterior para abrirlo' : module.duration_mins ? `${module.duration_mins} min` : 'Módulo'}
        </div>
      </div>
      <BadgeEstado estado={badge} />
      {!bloqueado && <Icono n="chevR" s={18} />}
    </>
  )

  const baseStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    width: '100%',
    textAlign: 'left' as const,
    padding: '16px 22px',
    minHeight: 68,
    borderTop: '1px solid var(--borde-suave)',
    background: enCurso ? 'var(--ambar-50)' : 'transparent',
  }

  if (bloqueado) {
    return (
      <div style={{ ...baseStyle, opacity: 0.62 }} aria-disabled="true">
        {inner}
      </div>
    )
  }

  return (
    <Link href={`/cursos/${module.course_id}/modulos/${module.id}`} style={baseStyle}>
      {inner}
    </Link>
  )
}