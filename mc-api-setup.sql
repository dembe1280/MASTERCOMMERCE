-- =====================================================================
-- Mastercommerce - SHARED API SETTINGS (run ONCE in Supabase > SQL Editor)
--
-- This is separate from the question-papers storage. It does not touch it.
--
--   * Everyone's browser can READ the shared AI settings (mc_api_get).
--   * Only someone who knows the owner passphrase can CHANGE them.
--   * The passphrase is stored only as a bcrypt hash, never as plain text.
--   * 8 wrong guesses in 15 minutes locks changes for 15 minutes.
--
-- STEP 1: replace PUT-YOUR-PASSPHRASE-HERE (below) with your passphrase,
--         run the whole script, then CLEAR the SQL editor so the
--         passphrase is not left on screen or in the query history.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.mc_api_config (
  id         int primary key default 1 check (id = 1),
  api_key    text not null default '',
  model      text not null default 'gemini-2.5-flash',
  language   text not null default 'Auto-detect',
  mode       text not null default 'Normal tutoring',
  updated_at timestamptz not null default now()
);
insert into public.mc_api_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.mc_api_admin (
  id        int primary key default 1 check (id = 1),
  code_hash text not null
);

create table if not exists public.mc_api_attempts (
  id bigserial primary key,
  at timestamptz not null default now()
);

-- No policies + RLS on = the tables cannot be read or written directly
-- from the browser. Only the functions below can reach them.
alter table public.mc_api_config   enable row level security;
alter table public.mc_api_admin    enable row level security;
alter table public.mc_api_attempts enable row level security;
revoke all on public.mc_api_config, public.mc_api_admin, public.mc_api_attempts from anon, authenticated;

-- ---- your passphrase (stored as a bcrypt hash) ----------------------
insert into public.mc_api_admin (id, code_hash)
values (1, extensions.crypt('pdbeatzrsa1974', extensions.gen_salt('bf', 10)))
on conflict (id) do update set code_hash = excluded.code_hash;

-- ---- internal: check a passphrase -> 'ok' | 'bad_code' | 'locked' ---
create or replace function public.mc_api_verify(p_code text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  h     text;
  fails int;
begin
  select count(*) into fails from public.mc_api_attempts where at > now() - interval '15 minutes';
  if fails >= 8 then return 'locked'; end if;

  select code_hash into h from public.mc_api_admin where id = 1;
  if h is not null and p_code is not null and p_code <> '' and h = crypt(p_code, h) then
    return 'ok';
  end if;

  insert into public.mc_api_attempts (at) values (now());
  delete from public.mc_api_attempts where at < now() - interval '1 day';
  return 'bad_code';
end;
$$;
revoke execute on function public.mc_api_verify(text) from public, anon, authenticated;

-- ---- public: everyone's browser reads the shared settings -----------
create or replace function public.mc_api_get()
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object('api_key', api_key, 'model', model, 'language', language, 'mode', mode)
  from public.mc_api_config where id = 1;
$$;

-- ---- owner: check passphrase (used when unlocking /admin2) ----------
create or replace function public.mc_api_check(p_code text)
returns text
language sql
security definer
set search_path = public, extensions
as $$ select public.mc_api_verify(p_code); $$;

-- ---- owner: save settings (blank key = keep the current key) --------
create or replace function public.mc_api_set(
  p_code text, p_api_key text, p_model text, p_language text, p_mode text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r text;
begin
  r := public.mc_api_verify(p_code);
  if r <> 'ok' then return r; end if;

  update public.mc_api_config set
    api_key    = case when coalesce(trim(p_api_key), '') = '' then api_key else trim(p_api_key) end,
    model      = coalesce(nullif(trim(p_model), ''), model),
    language   = coalesce(nullif(trim(p_language), ''), language),
    mode       = coalesce(nullif(trim(p_mode), ''), mode),
    updated_at = now()
  where id = 1;
  return 'ok';
end;
$$;

-- ---- owner: remove the shared key -----------------------------------
create or replace function public.mc_api_clear(p_code text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r text;
begin
  r := public.mc_api_verify(p_code);
  if r <> 'ok' then return r; end if;
  update public.mc_api_config set api_key = '', updated_at = now() where id = 1;
  return 'ok';
end;
$$;

grant execute on function public.mc_api_get()  to anon, authenticated;
grant execute on function public.mc_api_check(text) to anon, authenticated;
grant execute on function public.mc_api_set(text, text, text, text, text) to anon, authenticated;
grant execute on function public.mc_api_clear(text) to anon, authenticated;

-- make the new functions visible to the app right away
notify pgrst, 'reload schema';
