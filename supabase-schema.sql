-- Guarda la rutina planificada por usuario y día; la clave compuesta evita duplicados.
create table if not exists public.routine_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  day text not null,
  exercises jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day),
  constraint routine_plans_exercises_array check (jsonb_typeof(exercises) = 'array')
);

-- Activa RLS para que cada cuenta solo pueda acceder a sus propias filas.
alter table public.routine_plans enable row level security;

-- USING filtra las filas visibles; WITH CHECK impide insertar o cambiar a otro user_id.
drop policy if exists routine_plans_select_own on public.routine_plans;
create policy routine_plans_select_own
  on public.routine_plans for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists routine_plans_insert_own on public.routine_plans;
create policy routine_plans_insert_own
  on public.routine_plans for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists routine_plans_update_own on public.routine_plans;
create policy routine_plans_update_own
  on public.routine_plans for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Mantiene los nombres de los cinco días sincronizados entre dispositivos.
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  day_names jsonb not null,
  updated_at timestamptz not null default now(),
  constraint user_preferences_day_names_array check (
    jsonb_typeof(day_names) = 'array' and jsonb_array_length(day_names) = 5
  )
);

-- Evita accesos anónimos o cruzados entre cuentas a las preferencias personales.
alter table public.user_preferences enable row level security;

-- USING filtra las filas visibles; WITH CHECK impide asignar preferencias a otra cuenta.
drop policy if exists user_preferences_select_own on public.user_preferences;
create policy user_preferences_select_own
  on public.user_preferences for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists user_preferences_insert_own on public.user_preferences;
create policy user_preferences_insert_own
  on public.user_preferences for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists user_preferences_update_own on public.user_preferences;
create policy user_preferences_update_own
  on public.user_preferences for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Refresca el esquema que PostgREST utiliza tras crear la tabla nueva.
notify pgrst, 'reload schema';