-- PERFManager · Orange CI — Journal d'audit (écrit par triggers + code applicatif)
create table if not exists public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.users (id) on delete set null,
  action     varchar(50) not null,
  table_name varchar(50) not null,
  record_id  uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_user    on public.audit_logs (user_id);
create index if not exists idx_audit_logs_table   on public.audit_logs (table_name);
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

comment on table public.audit_logs is 'Traçabilité INSERT/UPDATE/DELETE ; accessible uniquement à ORANGE_ADMIN.';
