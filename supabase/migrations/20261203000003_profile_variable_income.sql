-- Renda variável (autônomo): o app divide cada entrada em vez de usar valores fixos por mês.
alter table public.profiles
  add column if not exists income_type text not null default 'fixed' check (income_type in ('fixed', 'variable')),
  add column if not exists goal_percent numeric not null default 10 check (goal_percent >= 0 and goal_percent <= 90);
