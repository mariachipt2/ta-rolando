begin;

create table public.site_rain_alert (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  mode text not null default 'always' check (mode in ('auto', 'always', 'off')),
  min_probability integer not null default 50 check (min_probability between 10 and 100),
  min_precipitation_mm numeric(5,1) not null default 2.0 check (min_precipitation_mm between 0 and 50),
  show_on_home boolean not null default true,
  show_on_weekend boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.site_rain_alert enable row level security;
revoke all on public.site_rain_alert from anon, authenticated;
grant select on public.site_rain_alert to anon, authenticated;
grant all on public.site_rain_alert to service_role;
create policy rain_alert_read on public.site_rain_alert for select to anon, authenticated using (true);
create trigger rain_alert_updated before update on public.site_rain_alert
  for each row execute function public.touch_event();
create trigger rain_alert_receipt after insert or update on public.site_rain_alert
  for each row execute function public.record_admin_save();

insert into public.site_rain_alert (mode, min_probability, min_precipitation_mm, show_on_home, show_on_weekend)
values ('always', 50, 2.0, true, true);

create function public.save_rain_alert(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare saved site_rain_alert%rowtype;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  update site_rain_alert set
    mode = p_data->>'mode',
    min_probability = (p_data->>'min_probability')::integer,
    min_precipitation_mm = (p_data->>'min_precipitation_mm')::numeric(5,1),
    show_on_home = (p_data->>'show_on_home')::boolean,
    show_on_weekend = (p_data->>'show_on_weekend')::boolean
  where singleton returning * into saved;
  if not found then raise exception 'Configuração do alerta de chuva ausente.'; end if;
  return jsonb_build_object('settings', to_jsonb(saved), 'saved_at', saved.updated_at);
end $$;
revoke execute on function public.save_rain_alert(jsonb) from public, anon;
grant execute on function public.save_rain_alert(jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
