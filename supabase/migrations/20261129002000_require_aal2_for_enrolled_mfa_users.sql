-- Require AAL2 for users who opted into TOTP MFA.
-- Users without a verified factor keep their existing AAL1 access.
-- The restrictive policy composes with existing role- and organization-scoped RLS.

begin;

do $$
declare
  target record;
  policy_name constant text := 'mfa_aal2_for_enrolled_users';
  policy_expr constant text :=
    '(not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = ''verified'') or (select auth.jwt() ->> ''aal'') = ''aal2'')';
begin
  for target in
    select n.nspname as schema_name, c.relname as table_name
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r', 'p')
       and c.relrowsecurity
  loop
    execute format(
      'drop policy if exists %I on %I.%I',
      policy_name, target.schema_name, target.table_name
    );

    execute format(
      'create policy %I on %I.%I as restrictive for all to authenticated using (%s) with check (%s)',
      policy_name, target.schema_name, target.table_name, policy_expr, policy_expr
    );
  end loop;
end;
$$;

commit;