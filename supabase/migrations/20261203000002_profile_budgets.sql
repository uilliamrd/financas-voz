alter table public.profiles add column budgets jsonb not null default '{}'::jsonb;
