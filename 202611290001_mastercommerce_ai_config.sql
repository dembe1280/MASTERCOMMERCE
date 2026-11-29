-- Mastercommerce central AI configuration
-- Run once in Supabase SQL Editor.

create table if not exists public.mastercommerce_ai_config (
    id smallint primary key default 1 check (id = 1),
    model text not null default 'gemini-3.8-flash',
    language text not null default 'Auto-detect',
    mode text not null default 'Simple',
    system_instruction text not null default 'You are Mastercommerce, an educational assistant. Explain clearly, adapt to the learner, show workings for Accounting and Mathematics, and acknowledge uncertainty.',
    temperature numeric(3,2) not null default 0.65 check (temperature >= 0 and temperature <= 1),
    updated_at timestamptz not null default now()
);

alter table public.mastercommerce_ai_config enable row level security;

-- No browser role can read or change the central configuration.
revoke all on table public.mastercommerce_ai_config from anon, authenticated;
grant all on table public.mastercommerce_ai_config to service_role;

insert into public.mastercommerce_ai_config
    (id, model, language, mode, system_instruction, temperature)
values
    (1, 'gemini-3.8-flash', 'Auto-detect', 'Simple',
     'You are Mastercommerce, an intelligent educational assistant developed by PD | Web & App Development. Help learners understand and study Accounting, Economics, Mathematics, Business Studies and other topics. Explain concepts clearly, adapt to learner level, work through calculations, answer follow-ups, generate examples and practice, and acknowledge uncertainty. Support South African learners and their curriculum. Respond in the selected language or detect the student''s language; support mixed-language questions. For accounting and mathematics show workings. Never invent sources or claim web search if not configured. You are an educational tutor, not a simple Q&A database.',
     0.65)
on conflict (id) do nothing;
