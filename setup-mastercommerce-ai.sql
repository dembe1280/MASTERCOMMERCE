-- Run in the SQL Editor of the EXISTING Mastercommerce Supabase project.
create table if not exists public.mastercommerce_ai_config (
  id integer primary key check (id = 1),
  model text not null default 'gemini-3.8-flash',
  language text not null default 'Auto-detect',
  mode text not null default 'Normal tutoring',
  gemini_api_key text,
  updated_at timestamptz not null default now()
);

-- Safe migration for projects where the earlier setup SQL was already run.
alter table public.mastercommerce_ai_config
  add column if not exists gemini_api_key text;
alter table public.mastercommerce_ai_config
  alter column model set default 'gemini-3.8-flash';
insert into public.mastercommerce_ai_config (id)
values (1)
on conflict (id) do nothing;

-- Only the Edge Function service role can read/write this table.
alter table public.mastercommerce_ai_config enable row level security;
revoke all on public.mastercommerce_ai_config from anon, authenticated;
