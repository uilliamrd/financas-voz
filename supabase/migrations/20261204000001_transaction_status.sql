-- Entradas a receber: status 'pending' fica fora do saldo, gráficos e dicas até ser marcado como recebido.
-- Para lançamentos pendentes, occurred_on é a data de vencimento.
alter table public.transactions
  add column if not exists status text not null default 'done' check (status in ('done', 'pending'));
create index if not exists transactions_user_pending on public.transactions (user_id, occurred_on) where status = 'pending';
