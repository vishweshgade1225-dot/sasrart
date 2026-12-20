-- =============================================================================
-- Make the owner an administrator (run ONCE, after creating the owner's login)
--
-- 1. Supabase Dashboard → Authentication → Users → "Add user" → "Create new user".
--    Enter the owner's email and a strong password, tick "Auto Confirm User".
-- 2. Replace the email below with that same email, then run this file in
--    Supabase Dashboard → SQL Editor.
--
-- Nobody can become an administrator from the website itself: the
-- admin_profiles table has no insert policy, so only this SQL (run by you,
-- the project owner) can add a row.
-- =============================================================================

insert into public.admin_profiles (id, email, full_name)
select id, email, 'Sahasra Upparapally'
from auth.users
where email = 'owner@example.com'          -- ← change this
on conflict (id) do nothing
returning id, email;

-- To remove an administrator later:
-- delete from public.admin_profiles where email = 'owner@example.com';
