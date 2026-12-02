-- Honigbrot intern: Eintragungen (Temperaturen, Reinigung, Unterweisung, Einarbeitung)
-- HACCP-tauglich: nur Einfügen, nie Ändern oder Löschen, Zeit setzt der Server, Zugriff nur mit PIN.
--
-- Läuft in der Supabase-Datenbank "honigbrot-Einkauf" (SQL-Editor). Miriam hat das Ausführen am 02.12.2026 freigegeben.
-- Es werden nur NEUE Objekte angelegt, an kz_docs/kz_config/kz_fail und den Funktionen kz_list/kz_set ändert sich nichts.
-- Die PIN-Prüfung nutzt dieselbe Funktion kz_check(p_pin) wie die Zählliste (Sperre nach 15 Fehlversuchen in 5 Minuten).
--
-- Rückbau (falls nötig): drop function ein_add, ein_list; drop table ein_eintrag;

create table if not exists public.ein_eintrag (
  id    bigint generated always as identity primary key,
  zeit  timestamptz not null default now(),                                    -- Serverzeit, nicht fälschbar
  tag   date        not null default ((now() at time zone 'Europe/Berlin')::date), -- Kalendertag in Berlin
  typ   text        not null,
  ref   text        not null,   -- was wurde erledigt, z. B. 'bar-K1', 'kueche-taeglich-3', 'brandschutz-2026'
  wer   text        not null,   -- Name der Person, die den Eintrag macht
  daten jsonb       not null default '{}'::jsonb,
  constraint ein_typ_ok check (typ in ('temperatur','abweichung','reinigung','bemerkung','gegenzeichnung',
                                       'ruhetag','unterweisung','einarbeitung','idee')),
  constraint ein_wer_ok check (length(btrim(wer)) between 2 and 60),
  constraint ein_ref_ok check (length(ref) between 1 and 120),
  constraint ein_daten_ok check (pg_column_size(daten) < 4000)
);

create index if not exists ein_eintrag_tag_typ on public.ein_eintrag (tag, typ);
create index if not exists ein_eintrag_ref on public.ein_eintrag (ref, zeit);

alter table public.ein_eintrag enable row level security;
revoke all on public.ein_eintrag from anon, authenticated, public;

-- Nachträglich nichts ändern, auch nicht mit Admin-Rechten über die normale Schnittstelle:
create or replace function public.ein_unveraenderbar() returns trigger
language plpgsql as $$
begin
  raise exception 'Eintragungen sind unveränderbar (HACCP)';
end $$;

drop trigger if exists ein_kein_update on public.ein_eintrag;
create trigger ein_kein_update before update or delete on public.ein_eintrag
  for each row execute function public.ein_unveraenderbar();
drop trigger if exists ein_kein_truncate on public.ein_eintrag;
create trigger ein_kein_truncate before truncate on public.ein_eintrag
  for each statement execute function public.ein_unveraenderbar();

-- Eintrag hinzufügen
create or replace function public.ein_add(p_pin text, p_typ text, p_ref text, p_wer text, p_daten jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text; r public.ein_eintrag;
begin
  c := kz_check(p_pin);
  if c <> 'ok' then return jsonb_build_object('ok', false, 'err', c); end if;
  if p_typ is null or p_typ not in ('temperatur','abweichung','reinigung','bemerkung','gegenzeichnung',
                                    'ruhetag','unterweisung','einarbeitung','idee') then
    return jsonb_build_object('ok', false, 'err', 'typ');
  end if;
  if p_wer is null or length(btrim(p_wer)) < 2 then return jsonb_build_object('ok', false, 'err', 'wer'); end if;
  insert into ein_eintrag(typ, ref, wer, daten)
    values (p_typ, left(btrim(p_ref), 120), left(btrim(p_wer), 60), coalesce(p_daten, '{}'::jsonb))
    returning * into r;
  return jsonb_build_object('ok', true, 'id', r.id, 'zeit', r.zeit, 'tag', r.tag);
exception when check_violation then
  return jsonb_build_object('ok', false, 'err', 'daten');
end $$;

-- Einträge lesen (Zeitraum, optional nach Typ)
create or replace function public.ein_list(p_pin text, p_von date, p_bis date, p_typ text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text; r jsonb;
begin
  c := kz_check(p_pin);
  if c <> 'ok' then return jsonb_build_object('ok', false, 'err', c); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'zeit', zeit, 'tag', tag, 'typ', typ, 'ref', ref,
                                              'wer', wer, 'daten', daten) order by id), '[]'::jsonb)
    into r
    from (select * from ein_eintrag
           where tag between coalesce(p_von, date '2000-01-01') and coalesce(p_bis, date '2100-01-01')
             and (p_typ is null or typ = p_typ)
           order by id limit 5000) x;
  return jsonb_build_object('ok', true, 'docs', r);
end $$;

revoke all on function public.ein_add(text, text, text, text, jsonb) from public;
revoke all on function public.ein_list(text, date, date, text) from public;
grant execute on function public.ein_add(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.ein_list(text, date, date, text) to anon, authenticated;

-- Kontrolle nach dem Ausführen (mit der echten PIN, im SQL-Editor):
--   select ein_add('<PIN>', 'bemerkung', 'test', 'Test', '{"text":"Probe"}');   -- ok:true
--   select ein_list('<PIN>', current_date, current_date);                       -- zeigt den Probeeintrag
--   update ein_eintrag set wer = 'x';                                           -- muss mit Fehler scheitern
-- Den Probeeintrag kann man danach NICHT löschen. Deshalb vorher mit Miriam klären, ob ein Probeeintrag in Ordnung ist,
-- oder die Kontrolle nur mit 'select ein_list(...)' und dem update-Test machen.
