-- Make the relational audit log append-only for application users.
-- Trusted SECURITY DEFINER triggers may continue writing as their owner;
-- authenticated clients can only read entries allowed by the existing admin RLS policy.
begin;

drop policy if exists sib_audit_log_admin_insert on public.sib_audit_log;
revoke insert, update, delete on public.sib_audit_log from anon, authenticated;
grant select on public.sib_audit_log to authenticated;

commit;
