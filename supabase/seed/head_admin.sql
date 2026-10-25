-- =====================================================================
-- "Head Admin" — a login with full admin access to every campus.
--
-- Run AFTER the migrations. Paste the whole file into the Supabase SQL
-- Editor and press Run.
--
-- Sign in by typing   Head Admin   as the name, with the password
-- "trueeducation". Like the teachers, it's offered a password change
-- after signing in (optional) — please take it, since this login can
-- see and change everything.
--
-- It isn't tied to a campus and teaches no classes. It sees the
-- Organization dashboard, School Admin for every campus, Teacher logins
-- and the Excel backup.
--
-- Safe to re-run: if Head Admin already exists it is switched back on
-- and made admin again. Its password is reset to "trueeducation" only
-- if it is still on the starting password, never if it was changed.
-- =====================================================================

do $$
declare
  admin_name constant text := 'Head Admin';
  default_password constant text := 'trueeducation';
  login  constant text := 'head.admin@admins.kesi.local';
  a_id   uuid;
begin
  -- Already on file under this name?
  select id into a_id from teachers
  where normalize_person_name(full_name) = normalize_person_name(admin_name)
  order by active desc, created_at
  limit 1;

  -- An earlier run may have made the login already.
  if a_id is null then
    select id into a_id from auth.users where email = login;
  end if;

  if a_id is null then
    a_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new,
      email_change, email_change_token_current, phone_change,
      phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', a_id, 'authenticated', 'authenticated',
      login, extensions.crypt(default_password, extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', admin_name),
      now(), now(),
      '', '', '', '', '', '', '', ''
    );

    insert into auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      a_id::text, a_id,
      jsonb_build_object('sub', a_id::text, 'email', login, 'email_verified', true),
      'email', now(), now(), now()
    );
  end if;

  insert into teachers (id, full_name, school_id, is_head_teacher, is_master_admin, active)
  values (a_id, admin_name, null, false, true, true)
  on conflict (id) do update
    set full_name = excluded.full_name,
        is_master_admin = true,
        acting_as_teacher = false,
        active = true;

  -- Starting password, unless it has already been changed.
  update auth.users u
  set encrypted_password = extensions.crypt(default_password, extensions.gen_salt('bf')),
      email_confirmed_at = coalesce(u.email_confirmed_at, now()),
      updated_at = now()
  from teachers t
  where t.id = a_id and u.id = t.id and t.password_changed_at is null;
end $$;

-- Check: one row, admin = true, active = true.
select t.full_name, t.is_master_admin as admin, t.active, u.email as login
from teachers t join auth.users u on u.id = t.id
where t.full_name = 'Head Admin';
