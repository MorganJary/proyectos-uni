-- ============================================================================
-- sedes_y_profiles.sql
--
-- Reconstruido a partir de frontend/src/lib/types/databases.ts y de
-- frontend/src/lib/actions/auth.ts. Lo que NO se pudo confirmar desde el código
-- está marcado con "REVISAR".
-- ============================================================================


-- ═══ 1. SEDES ═══════════════════════════════════════════════════════════════
-- profiles.sede guarda el id de la sede ('sede_1', 'sede_2'), que es lo que
-- valida RegisterSchema en auth.ts.

create table public.sedes (
    id         text primary key,
    nombre     text not null,
    activa     boolean not null default true,
    created_at timestamptz not null default now()
);

alter table public.sedes enable row level security;

-- REVISAR: 'sede_1' se llama "Sede Hualpén" (lo dice rollback-seed-demo.sql).
-- El nombre real de 'sede_2' no aparece en el código: corregirlo aquí.
insert into public.sedes (id, nombre) values
    ('sede_1', 'Sede Hualpén'),
    ('sede_2', 'Sede 2')
on conflict (id) do nothing;


-- ═══ 2. PROFILES ════════════════════════════════════════════════════════════
-- id es el mismo id del usuario de Supabase Auth. Si se borra el usuario, se
-- borra su perfil.

-- Tipo enumerado que menciona el plan de Supabase ("tipo profile_status").
create type public.profile_status as enum ('pendiente', 'activo', 'suspendido');

create table public.profiles (
    id                   uuid primary key references auth.users (id) on delete cascade,
    full_name            text not null default '',
    role                 text not null default 'trabajador'
                         check (role in ('admin', 'trabajador', 'profesor')),
    sede                 text not null references public.sedes (id),
    area_trabajo         text[] not null default '{}',
    fecha_nacimiento     date,
    avatar_url           text,
    firma_url            text,
    is_active            boolean not null default true,
    -- REVISAR: se asume que un registro nuevo queda 'pendiente' hasta que un
    -- admin lo aprueba (loginAction bloquea a los pendientes).
    status               public.profile_status not null default 'pendiente',
    rut                  text,
    requested_at         timestamptz,
    approved_by          uuid references public.profiles (id),
    approved_at          timestamptz,
    onboarding_completed boolean,
    is_demo              boolean not null default false,
    created_at           timestamptz not null default now(),
    updated_at           timestamptz not null default now()
);

alter table public.profiles enable row level security;


-- ═══ 3. FUNCIONES DE APOYO ══════════════════════════════════════════════════

-- Mantiene updated_at al día en cualquier tabla que lo use.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

-- ¿Quien llama es admin? ¿Es admin o profesor? Son security definer para que
-- las políticas de profiles puedan consultar profiles sin recursión infinita.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select p.role = 'admin' from public.profiles p where p.id = (select auth.uid())),
        false
    );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select p.role in ('admin', 'profesor') from public.profiles p where p.id = (select auth.uid())),
        false
    );
$$;


-- ═══ 4. TRIGGER DE REGISTRO ═════════════════════════════════════════════════
-- registerWorkerAction (auth.ts) llama a supabase.auth.signUp con estos datos
-- en options.data, que llegan acá como raw_user_meta_data:
--   full_name, sede, area_trabajo (UN texto), fecha_nacimiento, role.
--
-- SEGURIDAD: NO se copia 'role' desde esos datos. El endpoint de registro de
-- Supabase es público y cualquiera puede mandar role: 'admin'. Todo perfil
-- nuevo nace 'trabajador' y 'pendiente'; solo un admin puede cambiarlo.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
    insert into public.profiles (id, full_name, sede, area_trabajo, fecha_nacimiento, requested_at)
    values (
        new.id,
        coalesce(nullif(meta ->> 'full_name', ''), ''),
        coalesce(nullif(meta ->> 'sede', ''), 'sede_1'),
        case
            when nullif(meta ->> 'area_trabajo', '') is null then '{}'::text[]
            else array[meta ->> 'area_trabajo']
        end,
        nullif(meta ->> 'fecha_nacimiento', '')::date,
        now()
    );
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();


-- ═══ 5. PROTECCIÓN DE CAMPOS SENSIBLES ══════════════════════════════════════
-- Un trabajador puede editar su propio perfil (nombre, foto, firma, RUT...),
-- pero RLS no distingue columnas: este trigger impide que cambie su rol,
-- estado, sede, área u otros campos de control. Cuando escribe el service_role
-- o el editor SQL, auth.uid() es nulo y no se restringe nada.

create or replace function public.profiles_proteger_campos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is not null and not public.is_admin() then
        if new.id is distinct from old.id
           or new.role is distinct from old.role
           or new.status is distinct from old.status
           or new.is_active is distinct from old.is_active
           or new.is_demo is distinct from old.is_demo
           or new.sede is distinct from old.sede
           or new.area_trabajo is distinct from old.area_trabajo
           or new.requested_at is distinct from old.requested_at
           or new.approved_by is distinct from old.approved_by
           or new.approved_at is distinct from old.approved_at
        then
            raise exception 'No tienes permiso para modificar ese campo del perfil.'
                using errcode = '42501';
        end if;
    end if;
    return new;
end;
$$;

create trigger profiles_proteger_campos
    before update on public.profiles
    for each row execute function public.profiles_proteger_campos();

create trigger profiles_set_updated_at
    before update on public.profiles
    for each row execute function public.set_updated_at();


-- ═══ 6. POLÍTICAS DE SEGURIDAD (RLS) ════════════════════════════════════════

-- sedes: cualquiera puede leerlas (el nombre de una sede no es sensible);
-- solo un admin las modifica.
create policy sedes_select on public.sedes
    for select to anon, authenticated
    using (true);

create policy sedes_admin_escritura on public.sedes
    for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- profiles: cada usuario ve y edita el suyo; admin y profesor ven todos;
-- solo el admin edita los de otros. No hay política de INSERT ni DELETE: los
-- perfiles los crea el trigger y se borran junto con el usuario.
create policy profiles_select on public.profiles
    for select to authenticated
    using (id = (select auth.uid()) or public.is_staff());

create policy profiles_update_propio on public.profiles
    for update to authenticated
    using (id = (select auth.uid()))
    with check (id = (select auth.uid()));

create policy profiles_update_admin on public.profiles
    for update to authenticated
    using (public.is_admin())
    with check (public.is_admin());


-- ═══ 7. USUARIOS QUE YA EXISTÍAN ════════════════════════════════════════════
-- El usuario de prueba se creó antes de que existiera el trigger, así que no
-- tiene perfil (y por eso la app entraba en bucle). Se le crea uno 'activo'.
-- En un proyecto recién creado no hay usuarios y esto no hace nada.

insert into public.profiles (id, full_name, sede, status, requested_at, approved_at)
select
    u.id,
    coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), 'Usuario de prueba'),
    'sede_1',
    'activo',
    now(),
    now()
from auth.users u
on conflict (id) do nothing;