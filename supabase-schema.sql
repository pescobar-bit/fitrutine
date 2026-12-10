create table if not exists public.routine_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  day text not null,
  exercises jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day),
  constraint routine_plans_exercises_array check (jsonb_typeof(exercises) = 'array')
);

alter table public.routine_plans enable row level security;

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

notify pgrst, 'reload schema';