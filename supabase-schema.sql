-- Árvore de Natal 3D · Tony Max (@tony_max_silva)
-- Rodar no SQL Editor do seu projeto no Supabase (grátis).

create extension if not exists pgcrypto;

create table if not exists public.nomes_arvore (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 2 and 24),
  mensagem text check (mensagem is null or char_length(mensagem) <= 80),
  cor text not null default '#ffd166' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  aprovado boolean not null default true,
  criado_em timestamptz not null default now(),
  constraint nome_sem_link check (nome !~* '(https?://|www\.)'),
  constraint mensagem_sem_link check (mensagem is null or mensagem !~* '(https?://|www\.)')
);

alter table public.nomes_arvore enable row level security;

-- Leitura pública: apenas nomes aprovados
drop policy if exists "leitura publica aprovados" on public.nomes_arvore;
create policy "leitura publica aprovados"
  on public.nomes_arvore for select
  to anon, authenticated
  using (aprovado = true);

-- Inserção pública: qualquer visitante coloca o nome (validado pelos checks)
drop policy if exists "insercao publica" on public.nomes_arvore;
create policy "insercao publica"
  on public.nomes_arvore for insert
  to anon, authenticated
  with check (aprovado = true);

-- Sem UPDATE/DELETE públicos: moderação só pelo painel do Supabase (aprovado = false).

-- Ativa Realtime para nomes novos aparecerem ao vivo na árvore
do $$
begin
  alter publication supabase_realtime add table public.nomes_arvore;
exception
  when duplicate_object then null;
end $$;

-- Nome inicial do Tony (sem duplicar se rodar o script novamente)
insert into public.nomes_arvore (nome, mensagem, cor)
select 'Tony Max', 'Feliz Natal e um 2027 iluminado pra todo mundo!', '#ffd166'
where not exists (
  select 1 from public.nomes_arvore where lower(nome) = 'tony max'
);
