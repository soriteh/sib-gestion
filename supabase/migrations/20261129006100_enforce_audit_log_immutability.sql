-- Make audit events immutable even if a privileged role is accidentally re-granted DML.
begin;

create or replace function private.sib_reject_audit_log_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  raise exception 'Les entrées du journal d’audit sont immuables.'
    using errcode = '55000';
end;
$function$;

revoke all on function private.sib_reject_audit_log_mutation() from public, anon, authenticated, service_role;

drop trigger if exists trg_sib_audit_log_no_row_mutation on public.sib_audit_log;
create trigger trg_sib_audit_log_no_row_mutation
before update or delete on public.sib_audit_log
for each row execute function private.sib_reject_audit_log_mutation();

drop trigger if exists trg_sib_audit_log_no_truncate on public.sib_audit_log;
create trigger trg_sib_audit_log_no_truncate
before truncate on public.sib_audit_log
for each statement execute function private.sib_reject_audit_log_mutation();

commit;
