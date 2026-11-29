-- RPC guard for Edge Functions that perform privileged work with service_role.
-- A verified TOTP factor requires the caller's JWT to carry AAL2.
-- Accounts without an enrolled verified factor retain existing access.
begin;

create or replace function public.sib_mfa_aal2_guard()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    not private.sib_has_verified_mfa_factor()
    or coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

revoke all on function public.sib_mfa_aal2_guard() from public, anon;
grant execute on function public.sib_mfa_aal2_guard() to authenticated;

commit;
