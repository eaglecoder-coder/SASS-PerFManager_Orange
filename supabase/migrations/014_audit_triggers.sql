-- PERFManager · Orange CI — Triggers d'audit + horodatage updated_at

-- Horodatage automatique
create or replace function public.set_updated_at()
returns trigger language plpgsql as
$$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Fonction générique d'audit : trace INSERT / UPDATE / DELETE avec ancien et nouveau payload.
create or replace function public.audit_trigger_func()
returns trigger language plpgsql security definer set search_path = public as
$$
declare
  v_record_id uuid;
begin
  if (tg_op = 'DELETE') then
    v_record_id := old.id;
    insert into public.audit_logs (user_id, action, table_name, record_id, old_values, new_values, ip_address)
    values (auth.uid(), 'DELETE', tg_table_name, v_record_id, to_jsonb(old), null, inet_client_addr());
    return old;
  elsif (tg_op = 'UPDATE') then
    v_record_id := new.id;
    insert into public.audit_logs (user_id, action, table_name, record_id, old_values, new_values, ip_address)
    values (auth.uid(), 'UPDATE', tg_table_name, v_record_id, to_jsonb(old), to_jsonb(new), inet_client_addr());
    return new;
  else
    v_record_id := new.id;
    insert into public.audit_logs (user_id, action, table_name, record_id, old_values, new_values, ip_address)
    values (auth.uid(), 'INSERT', tg_table_name, v_record_id, null, to_jsonb(new), inet_client_addr());
    return new;
  end if;
end;
$$;

-- Application sur les tables métier (audit_logs et notifications exclues)
do $$
declare
  t text;
begin
  foreach t in array array[
    'regions','partners','outlets','users','indicators',
    'objectives','performances','commission_scales','action_plans'
  ] loop
    execute format('drop trigger if exists trg_updated_at on public.%I', t);
    execute format(
      'create trigger trg_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t);

    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format(
      'create trigger trg_audit after insert or update or delete on public.%I
       for each row execute function public.audit_trigger_func()', t);
  end loop;
end;
$$;

comment on function public.audit_trigger_func is 'Alimente public.audit_logs sur toute mutation des tables métier.';
