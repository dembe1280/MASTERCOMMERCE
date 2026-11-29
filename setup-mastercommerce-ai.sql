-- Run once in the EXISTING Mastercommerce Supabase project's SQL Editor.
create table if not exists public.mastercommerce_ai_config (
  id integer primary key check (id = 1),
  model text not null default 'gemini-2.5-flash',
  language text not null default 'Auto-detect',
  mode text not null default 'Normal tutoring',
  updated_at timestamptz not null default now()
);
insert into public.mastercommerce_ai_config (id)
values (1)
on conflict (id) do nothing;

-- Only the Edge Function service role can read/write this configuration.
alter table public.mastercommerce_ai_config enable row level security;
revoke all on public.mastercommerce_ai_config from anon, authenticated;
