-- Validate public course inquiries and add a per-contact submission throttle.
-- Public users may set only the inquiry fields; status and timestamps remain server-controlled.
begin;

create or replace function private.sib_validate_formation_inquiry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_recent_count integer;
begin
  new.full_name := btrim(new.full_name);
  new.phone := btrim(new.phone);
  new.course := btrim(new.course);
  new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  new.level := nullif(btrim(coalesce(new.level, '')), '');
  new.message := nullif(btrim(coalesce(new.message, '')), '');

  if length(new.full_name) not between 2 and 160 then
    raise exception 'Nom invalide (2 à 160 caractères).' using errcode = '22023';
  end if;
  if length(new.phone) not between 6 and 40 or new.phone !~ '^[0-9+() .-]{6,40}$' then
    raise exception 'Numéro de téléphone invalide.' using errcode = '22023';
  end if;
  if new.email is not null and (length(new.email) > 254 or new.email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then
    raise exception 'Adresse e-mail invalide.' using errcode = '22023';
  end if;
  if length(new.course) not between 2 and 160 then
    raise exception 'Formation invalide.' using errcode = '22023';
  end if;
  if new.level is not null and length(new.level) > 80 then
    raise exception 'Niveau trop long.' using errcode = '22023';
  end if;
  if new.message is not null and length(new.message) > 3000 then
    raise exception 'Message trop long (maximum 3000 caractères).' using errcode = '22023';
  end if;

  new.status := 'nouvelle';
  new.created_at := now();

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('phone:' || new.phone, 0));
  if new.email is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('email:' || new.email, 0));
  end if;

  select count(*) into v_recent_count
    from public.sib_formation_inquiries i
   where i.created_at >= now() - interval '10 minutes'
     and (
       (new.email is not null and lower(i.email) = new.email)
       or i.phone = new.phone
     );

  if v_recent_count >= 3 then
    raise exception 'Trop de demandes envoyées récemment. Réessayez dans quelques minutes.' using errcode = 'P0001';
  end if;

  return new;
end;
$function$;

revoke all on function private.sib_validate_formation_inquiry() from public, anon, authenticated;

drop trigger if exists trg_sib_validate_formation_inquiry on public.sib_formation_inquiries;
create trigger trg_sib_validate_formation_inquiry
before insert on public.sib_formation_inquiries
for each row execute function private.sib_validate_formation_inquiry();

revoke insert on public.sib_formation_inquiries from anon;
grant insert (full_name, phone, email, level, course, message)
on public.sib_formation_inquiries to anon;

commit;
