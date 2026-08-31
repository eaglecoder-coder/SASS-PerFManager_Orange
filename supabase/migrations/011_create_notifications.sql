-- PERFManager · Orange CI — Notifications et alertes par utilisateur
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  type       varchar(50) not null,
  title      varchar(200) not null,
  message    text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id, is_read, created_at desc);

comment on table  public.notifications is 'Alertes (saisie manquante, objectif à risque, tendance, prévision) poussées par utilisateur.';
comment on column public.notifications.type is 'missing_entry | objective_risk | trend_down | forecast | info.';
