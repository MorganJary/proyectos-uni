-- ============================================================================
-- cursos_modulos_quizzes.sql
--
-- Reconstruido a partir de frontend/src/lib/types/databases.ts. Lo que NO se
-- pudo confirmar desde el código está marcado con "REVISAR".
-- ============================================================================


-- ═══ 1. COURSES ═════════════════════════════════════════════════════════════

create table public.courses (
    id                   uuid primary key default gen_random_uuid(),
    title                text not null,
    description          text,
    thumbnail_url        text,
    is_published         boolean not null default false,
    order_index          integer not null default 0,
    created_by           uuid references public.profiles (id) on delete set null,
    -- Áreas de trabajo a las que va dirigido (null = sin restricción).
    target_areas         text[],
    -- REVISAR: se asume una fecha sin hora. Si la app guarda hora, cambiar a timestamptz.
    deadline             date,
    deadline_description text,
    is_demo              boolean not null default false,
    -- Curso desde el que se duplicó este (solo trazabilidad; el clon es independiente).
    duplicated_from      uuid references public.courses (id) on delete set null,
    created_at           timestamptz not null default now(),
    updated_at           timestamptz not null default now()
);

create index courses_publicados_idx on public.courses (is_published, order_index);

create trigger courses_set_updated_at
    before update on public.courses
    for each row execute function public.set_updated_at();


-- ═══ 2. MODULES ═════════════════════════════════════════════════════════════

create table public.modules (
    id              uuid primary key default gen_random_uuid(),
    course_id       uuid not null references public.courses (id) on delete cascade,
    title           text not null,
    description     text,
    content_type    text not null
                    check (content_type in ('video', 'pdf', 'slides', 'quiz', 'texto')),
    -- El tipo declara content_url como obligatorio, aun para módulos 'texto' y
    -- 'quiz': por eso el valor por defecto es vacío.
    content_url     text not null default '',
    -- HTML ya saneado en el servidor. Solo se usa con content_type = 'texto'.
    content_html    text,
    order_index     integer not null default 0,
    duration_mins   integer,
    is_required     boolean not null default true,
    is_final_module boolean not null default false,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

create index modules_curso_idx on public.modules (course_id, order_index);

create trigger modules_set_updated_at
    before update on public.modules
    for each row execute function public.set_updated_at();


-- ═══ 3. QUIZZES ═════════════════════════════════════════════════════════════

create table public.quizzes (
    id            uuid primary key default gen_random_uuid(),
    module_id     uuid not null references public.modules (id) on delete cascade,
    title         text not null,
    -- REVISAR: los valores por defecto (70 % y 3 intentos) son una suposición;
    -- el código siempre los lee de esta tabla.
    passing_score integer not null default 70 check (passing_score between 0 and 100),
    max_attempts  integer not null default 3 check (max_attempts >= 1),
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);

-- REVISAR: no se fuerza un solo quiz por módulo porque el código no lo demuestra.
create index quizzes_modulo_idx on public.quizzes (module_id);

create trigger quizzes_set_updated_at
    before update on public.quizzes
    for each row execute function public.set_updated_at();


-- ═══ 4. QUESTIONS ═══════════════════════════════════════════════════════════
-- options es una lista de { "id": "a" | "b" | "c" | "d", "text": "..." }.

create table public.questions (
    id             uuid primary key default gen_random_uuid(),
    quiz_id        uuid not null references public.quizzes (id) on delete cascade,
    question_text  text not null,
    options        jsonb not null check (jsonb_typeof(options) = 'array'),
    correct_option text not null check (correct_option in ('a', 'b', 'c', 'd')),
    order_index    integer not null default 0,
    created_at     timestamptz not null default now()
);

create index questions_quiz_idx on public.questions (quiz_id, order_index);


-- ═══ 5. POLÍTICAS DE SEGURIDAD (RLS) ════════════════════════════════════════
-- Regla general: un trabajador solo ve cursos PUBLICADOS y lo que cuelga de
-- ellos; admin y profesor ven y editan todo. Quien no inició sesión no ve nada.
-- (La restricción por área de trabajo la sigue aplicando el código de la app.)

alter table public.courses   enable row level security;
alter table public.modules   enable row level security;
alter table public.quizzes   enable row level security;
alter table public.questions enable row level security;

-- courses
create policy courses_select on public.courses
    for select to authenticated
    using (is_published or public.is_staff());

create policy courses_staff_escritura on public.courses
    for all to authenticated
    using (public.is_staff())
    with check (public.is_staff());

-- modules (visibles si su curso está publicado)
create policy modules_select on public.modules
    for select to authenticated
    using (
        public.is_staff()
        or exists (
            select 1 from public.courses c
            where c.id = modules.course_id and c.is_published
        )
    );

create policy modules_staff_escritura on public.modules
    for all to authenticated
    using (public.is_staff())
    with check (public.is_staff());

-- quizzes
create policy quizzes_select on public.quizzes
    for select to authenticated
    using (
        public.is_staff()
        or exists (
            select 1
            from public.modules m
            join public.courses c on c.id = m.course_id
            where m.id = quizzes.module_id and c.is_published
        )
    );

create policy quizzes_staff_escritura on public.quizzes
    for all to authenticated
    using (public.is_staff())
    with check (public.is_staff());

-- questions
-- ⚠ SEGURIDAD · REVISAR: esta política deja que un trabajador lea las
-- preguntas de un curso publicado, y eso incluye correct_option (RLS no puede
-- ocultar una columna). Hoy la corrección la hace el código de la app; cuando
-- la API de AWS corrija los quizzes (fase 2), hay que revocar el acceso a
-- correct_option para el rol authenticated.
create policy questions_select on public.questions
    for select to authenticated
    using (
        public.is_staff()
        or exists (
            select 1
            from public.quizzes z
            join public.modules m on m.id = z.module_id
            join public.courses c on c.id = m.course_id
            where z.id = questions.quiz_id and c.is_published
        )
    );

create policy questions_staff_escritura on public.questions
    for all to authenticated
    using (public.is_staff())
    with check (public.is_staff());