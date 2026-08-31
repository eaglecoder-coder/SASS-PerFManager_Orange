-- PERFManager · Orange CI — Plans d'action correctifs par PdV
create table if not exists public.action_plans (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets (id) on delete cascade,
  title       varchar(200) not null,
  problem     text,
  objective   text,
  action      text,
  responsible text,
  start_date  date,
  end_date    date,
  priority    varchar(20) not null default 'medium',
  status      varchar(20) not null default 'todo',
  comments    text,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint chk_action_plans_priority check (priority in ('low','medium','high','critical')),
  constraint chk_action_plans_status   check (status in ('todo','in_progress','done','cancelled')),
  constraint chk_action_plans_dates    check (end_date is null or start_date is null or end_date >= start_date)
);

create index if not exists idx_action_plans_outlet on public.action_plans (outlet_id);
create index if not exists idx_action_plans_status on public.action_plans (status);

comment on table public.action_plans is 'Plans d\'action correctifs liés aux écarts de performance.';
