-- Separate the public course catalogue policy from the private site-admin helper.
-- Anonymous users must be able to read published courses without requiring
-- USAGE/EXECUTE on the private schema. Authenticated site admins retain their
-- additional visibility for unpublished courses.

begin;

drop policy if exists "Public can read published formation courses"
  on public.sib_formation_courses;

create policy "Public can read published formation courses"
  on public.sib_formation_courses
  for select
  to anon
  using (published = true);

create policy "Authenticated can read published formation courses"
  on public.sib_formation_courses
  for select
  to authenticated
  using (
    published = true
    or (select private.sib_is_site_admin())
  );

do $$
begin
  if not has_table_privilege('anon', 'public.sib_formation_courses', 'SELECT') then
    raise exception 'Anonymous SELECT grant missing on published course catalogue';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'sib_formation_courses'
      and policyname = 'Public can read published formation courses'
      and roles @> array['anon']::name[]
  ) then
    raise exception 'Anonymous published-course policy was not created';
  end if;
end
$$;

commit;
