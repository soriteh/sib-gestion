-- Serialize first-administrator bootstrap attempts for the SIB organization.
-- Locking the organization row prevents two concurrent sign-ups from both
-- observing an empty membership list and both becoming administrators.

begin;

create or replace function public.sib_bootstrap_first_admin(
  p_organization_id uuid,
  p_full_name text default ''
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Connectez-vous au compte que vous souhaitez enregistrer comme premier administrateur.' using errcode = '28000';
  end if;

  if p_organization_id <> '6070dc4b-5c5e-402c-911b-735cb754d241'::uuid then
    raise exception 'Identifiant d’organisation invalide.' using errcode = '42501';
  end if;

  -- Serialize bootstrap attempts for this organization.
  perform 1
    from public.organizations o
   where o.id = p_organization_id
   for update;

  if not found then
    raise exception 'Organisation Soritech Innov Business introuvable.' using errcode = 'P0002';
  end if;

  if exists (
    select 1
      from public.organization_memberships m
     where m.organization_id = p_organization_id
  ) then
    raise exception 'Un compte est déjà rattaché à cette organisation. Utilisez la connexion habituelle.' using errcode = '42501';
  end if;

  insert into public.organization_memberships (organization_id, user_id, role, active)
  values (p_organization_id, v_uid, 'Administrateur', true);

  return 'Administrateur';
end;
$$;

revoke all on function public.sib_bootstrap_first_admin(uuid, text) from public, anon;
grant execute on function public.sib_bootstrap_first_admin(uuid, text) to authenticated;

commit;
