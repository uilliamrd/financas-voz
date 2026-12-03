# Finanças por voz

App pessoal de finanças: você fala "gastei 15 reais na padaria" e ele registra a saída, com categoria, local e data. Mostra gráficos, entende a rotina (gastos fixos, recorrentes, dias de pico) e gera dicas semanais conforme seus objetivos: controlar gastos, montar a reserva de emergência e começar a investir.

## O que tem

- **Registro por voz**: usa o reconhecimento de voz do próprio navegador (gratuito, em pt-BR). O texto vai para a IA (Claude ou um modelo do OpenRouter), que devolve os lançamentos. Uma frase pode gerar vários ("paguei 120 de luz e 80 de internet").
- **Confirmação em um toque**: o cartão salva sozinho em 4 segundos. Se você corrigir a categoria, o app aprende ("padaria = Alimentação") e usa a regra nas próximas vezes.
- **Foto da nota fiscal**: tire foto do cupom e a IA lê o valor total, o local e a data.
- **Sem IA também funciona**: se a chave da API não estiver configurada ou a IA falhar, um interpretador local cuida do registro e das dicas básicas.
- **Telas**: Início (saldo do mês, quanto pode gastar hoje, contas a vencer, alertas de orçamento, dica do dia), Gráficos (categorias, entradas x saídas por mês, comparação com a média, dias da semana, gastos recorrentes), Objetivos (progresso e quanto guardar por mês), Dicas (geradas toda semana), Histórico (busca e edição) e Ajustes (renda, contas fixas, orçamentos, categorias próprias, regras aprendidas, importação de extrato OFX/CSV).
- **Renda fixa ou variável**: para autônomo, o app não conta com valor fixo por mês. A cada entrada ele mostra quanto vai para as contas e gastos do mês, quanto vai para os objetivos (uma % que você escolhe, padrão 10%) e quanto fica livre. O "pode gastar hoje" usa só o que já entrou.
- **App instalável (PWA)**: funciona como app no Android e no iPhone, com atalho "Registrar gasto".

## Stack

Next.js 15 (App Router) + Tailwind 4 + Recharts · Supabase (Postgres, login e segurança por usuário) · API do Claude (`claude-opus-5-5`) ou OpenRouter · Vercel ou Netlify.

## Publicar na Vercel (uma vez, cerca de 10 minutos)

1. Entre em [vercel.com](https://vercel.com) com sua conta do GitHub e clique em **Add New → Project**.
2. Escolha o repositório `financas-voz` e clique em **Import**.
3. Em **Environment Variables**, adicione as três variáveis (os valores do Supabase estão em `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - A chave da IA, **uma** das duas (ou nenhuma, e o app usa o interpretador local):
     - `ANTHROPIC_API_KEY`: chave da API do Claude, criada em [platform.claude.com](https://platform.claude.com/settings/keys). Melhor qualidade, cobrada por uso.
     - `OPENROUTER_API_KEY`: chave criada em [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys). Por padrão usa `openrouter/free`, que escolhe um modelo grátis a cada pedido. Para fixar um modelo, adicione `OPENROUTER_MODEL` com o ID copiado de [openrouter.ai/models](https://openrouter.ai/models). Se as duas chaves existirem, o app usa a do Claude.
4. Clique em **Deploy**. No fim, a Vercel mostra o endereço do app (algo como `financas-voz.vercel.app`).
5. No Supabase, abra o projeto **financas-voz** → **Authentication → URL Configuration** e coloque o endereço da Vercel em **Site URL**. Isso faz o link de confirmação do e-mail voltar para o app.
   - Como o app é só seu, você pode também desligar **Authentication → Sign In / Providers → Email → Confirm email** para entrar direto, sem confirmar e-mail.
6. Abra o endereço no celular, crie sua conta e instale: no Android, menu ⋮ → **Instalar app**; no iPhone (Safari), compartilhar → **Adicionar à Tela de Início**.

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # e preencha ANTHROPIC_API_KEY ou OPENROUTER_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # testes do interpretador, cálculos e importação
```

## Banco de dados

As tabelas (`profiles`, `transactions`, `rules`, `goals`, `tips`) estão em `supabase/migrations/` e já foram aplicadas no projeto Supabase `financas-voz` (região São Paulo). Toda tabela tem Row Level Security: cada usuário só lê e grava os próprios dados. As rotas `/api/*` só respondem com um login válido, para ninguém usar sua chave da IA.

## Custos

- Supabase e Vercel: plano gratuito cobre uso pessoal.
- Reconhecimento de voz: gratuito (do navegador).
- OpenRouter com `openrouter/free`: gratuito, com limite diário de pedidos e qualidade variável (o modelo muda a cada pedido). Modelos grátis podem guardar os textos enviados para treino; veja a política de dados no site deles.
- API do Claude: cobrada por uso. Cada registro por voz é uma chamada curta e as dicas são geradas uma vez por semana. Acompanhe o gasto no painel da plataforma e defina um limite mensal lá.

## Observações

- O reconhecimento de voz funciona no Chrome (Android e computador), Edge e Safari. Em navegadores sem suporte, use o microfone do teclado do celular no campo de texto.
- Lembretes de contas aparecem dentro do app (tela Início). Notificações push no celular ficaram para uma próxima versão.
- As dicas são de organização e hábito, não recomendação de investimento.
