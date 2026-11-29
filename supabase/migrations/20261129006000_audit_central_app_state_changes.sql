-- Record immutable metadata for every central SIB app-state insert/update/delete.
-- The audit record stores SHA-256 fingerprints and changed top-level keys only,
-- never the full business JSON (which can contain personal and financial data).
begin;

create or replace function private.sib_audit_app_state_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_org uuid;
  v_actor uuid;
  v_entity_id text;
  v_action text;
  v_before jsonb;
  v_after jsonb;
  v_changed_keys jsonb := '[]'::jsonb;
begin
  if tg_op = 'INSERT' then
    v_org := new.organization_id;
    v_actor := coalesce(auth.uid(), new.updated_by);
    v_entity_id := new.organization_id::text;
    v_action := 'app_state_created';

    select coalesce(pg_catalog.jsonb_agg(k order by k), '[]'::jsonb)
      into v_changed_keys
      from pg_catalog.jsonb_object_keys(new.state) as keys(k);

    v_after := pg_catalog.jsonb_build_object(
      'version', new.version,
      'state_sha256', pg_catalog.encode(
        extensions.digest(pg_catalog.convert_to(new.state::text, 'UTF8'), 'sha256'),
        'hex'
      ),
      'state_bytes', pg_catalog.octet_length(new.state::text),
      'changed_keys', v_changed_keys
    );
  elsif tg_op = 'UPDATE' then
    if new.state is not distinct from old.state
       and new.version is not distinct from old.version
       and new.updated_by is not distinct from old.updated_by then
      return new;
    end if;

    v_org := new.organization_id;
    v_actor := coalesce(auth.uid(), new.updated_by);
    v_entity_id := new.organization_id::text;
    v_action := 'app_state_updated';

    select coalesce(pg_catalog.jsonb_agg(k order by k), '[]'::jsonb)
      into v_changed_keys
      from (
        select key as k from pg_catalog.jsonb_object_keys(new.state) as new_keys(key)
        union
        select key as k from pg_catalog.jsonb_object_keys(old.state) as old_keys(key)
      ) keys
     where (new.state -> k) is distinct from (old.state -> k);

    v_before := pg_catalog.jsonb_build_object(
      'version', old.version,
      'state_sha256', pg_catalog.encode(
        extensions.digest(pg_catalog.convert_to(old.state::text, 'UTF8'), 'sha256'),
        'hex'
      ),
      'state_bytes', pg_catalog.octet_length(old.state::text)
    );

    v_after := pg_catalog.jsonb_build_object(
      'version', new.version,
      'state_sha256', pg_catalog.encode(
        extensions.digest(pg_catalog.convert_to(new.state::text, 'UTF8'), 'sha256'),
        'hex'
      ),
      'state_bytes', pg_catalog.octet_length(new.state::text),
      'changed_keys', v_changed_keys
    );
  else
    v_org := old.organization_id;
    v_actor := coalesce(auth.uid(), old.updated_by);
    v_entity_id := old.organization_id::text;
    v_action := 'app_state_deleted';

    v_before := pg_catalog.jsonb_build_object(
      'version', old.version,
      'state_sha256', pg_catalog.encode(
        extensions.digest(pg_catalog.convert_to(old.state::text, 'UTF8'), 'sha256'),
        'hex'
      ),
      'state_bytes', pg_catalog.octet_length(old.state::text)
    );
  end if;

  insert into public.sib_audit_log (
    organization_id,
    actor_user_id,
    action,
    entity_table,
    entity_id,
    before_data,
    after_data
  ) values (
    v_org,
    v_actor,
    v_action,
    'sib_app_state',
    v_entity_id,
    v_before,
    v_after
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

revoke all on function private.sib_audit_app_state_change() from public, anon, authenticated, service_role;

drop trigger if exists trg_sib_app_state_audit on public.sib_app_state;
create trigger trg_sib_app_state_audit
after insert or update or delete on public.sib_app_state
for each row execute function private.sib_audit_app_state_change();

-- Only the trigger owner may write audit records. Admins retain read-only access
-- through the existing organization-scoped SELECT policy.
revoke all on table public.sib_audit_log from public, anon, authenticated, service_role;
grant select on table public.sib_audit_log to authenticated;

commit;
