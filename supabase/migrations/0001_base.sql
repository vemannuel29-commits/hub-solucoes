-- Hub de Soluções - base do MVP: perfis, clientes, tarefas, documentos e solicitações.
-- Rodar no Supabase (SQL Editor ou `supabase db push`).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type papel as enum ('socio', 'gestor', 'colaborador', 'cliente');
create type departamento as enum ('fiscal', 'contabil', 'pessoal', 'societario', 'financeiro', 'geral');
create type status_tarefa as enum ('pendente', 'em_andamento', 'concluida', 'cancelada');
create type status_solicitacao as enum ('aberta', 'respondida', 'fechada');
create type regime as enum ('MEI', 'Simples Nacional', 'Lucro Presumido', 'Lucro Real');

-- ---------------------------------------------------------------------------
-- Perfis (um por usuário do Supabase Auth)
-- O papel vem de raw_app_meta_data, que só o administrador (service role) define.
-- ---------------------------------------------------------------------------
create table perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null,
  papel papel not null default 'colaborador',
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create or replace function public.criar_perfil_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfis (id, nome, email, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    new.email,
    coalesce((new.raw_app_meta_data ->> 'papel')::papel, 'cliente')
  );
  return new;
end $$;

create trigger ao_criar_usuario
after insert on auth.users
for each row execute function public.criar_perfil_novo_usuario();

-- ---------------------------------------------------------------------------
-- Clientes do escritório
-- ---------------------------------------------------------------------------
create table clientes (
  id uuid primary key default gen_random_uuid(),
  razao_social text not null,
  nome_fantasia text,
  cnpj text not null unique check (cnpj ~ '^[0-9]{14}$'),
  regime regime not null,
  inscricao_estadual text,
  municipio text,
  uf char(2) not null default 'PI',
  responsavel_id uuid references perfis (id) on delete set null,
  email text,
  telefone text,
  certificado_validade date,
  observacoes text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Usuários do portal ligados a cada cliente
create table cliente_usuarios (
  cliente_id uuid not null references clientes (id) on delete cascade,
  usuario_id uuid not null references perfis (id) on delete cascade,
  primary key (cliente_id, usuario_id)
);

-- ---------------------------------------------------------------------------
-- Obrigações recorrentes (modelo) e tarefas
-- ---------------------------------------------------------------------------
create table obrigacoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  departamento departamento not null,
  regimes regime[] not null,
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  -- true: vence no mês seguinte à competência (ex.: DAS de março vence em abril)
  mes_seguinte boolean not null default true,
  ativo boolean not null default true
);

create table tarefas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes (id) on delete cascade,
  obrigacao_id uuid references obrigacoes (id) on delete set null,
  titulo text not null,
  descricao text,
  departamento departamento not null default 'geral',
  responsavel_id uuid references perfis (id) on delete set null,
  competencia date,
  vencimento date not null,
  status status_tarefa not null default 'pendente',
  concluida_em timestamptz,
  criado_por uuid references perfis (id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);

create unique index tarefas_obrigacao_unica
  on tarefas (cliente_id, obrigacao_id, competencia)
  where obrigacao_id is not null;
create index tarefas_vencimento on tarefas (vencimento) where status in ('pendente', 'em_andamento');

-- ---------------------------------------------------------------------------
-- Documentos (arquivos no bucket "documentos", caminho <cliente_id>/<arquivo>)
-- ---------------------------------------------------------------------------
create table documentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  nome text not null,
  caminho text not null unique,
  categoria text not null default 'outros'
    check (categoria in ('guia', 'certidao', 'contrato', 'folha', 'balancete', 'enviado_pelo_cliente', 'outros')),
  competencia date,
  visivel_cliente boolean not null default true,
  enviado_por uuid references perfis (id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Solicitações do cliente
-- ---------------------------------------------------------------------------
create table solicitacoes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  assunto text not null,
  mensagem text not null,
  status status_solicitacao not null default 'aberta',
  -- canal de entrada: portal agora; whatsapp na Fase 2
  origem text not null default 'portal' check (origem in ('portal', 'whatsapp', 'interno')),
  resposta text,
  criado_por uuid references perfis (id) on delete set null default auth.uid(),
  respondido_por uuid references perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  respondido_em timestamptz
);

-- ---------------------------------------------------------------------------
-- Funções de permissão
-- ---------------------------------------------------------------------------
create or replace function public.meu_papel()
returns papel language sql stable security definer set search_path = public as $$
  select papel from perfis where id = auth.uid() and ativo
$$;

create or replace function public.eh_equipe()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() in ('socio', 'gestor', 'colaborador'), false)
$$;

create or replace function public.eh_gestor()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() in ('socio', 'gestor'), false)
$$;

create or replace function public.acessa_cliente(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_equipe()
      or exists (select 1 from cliente_usuarios cu
                 where cu.cliente_id = cid and cu.usuario_id = auth.uid())
$$;

-- ---------------------------------------------------------------------------
-- Geração das tarefas do mês a partir das obrigações
-- ---------------------------------------------------------------------------
create or replace function public.gerar_tarefas_competencia(p_competencia date)
returns int language plpgsql security definer set search_path = public as $$
declare
  comp date := date_trunc('month', p_competencia)::date;
  qtd int;
begin
  if not public.eh_gestor() then
    raise exception 'Apenas sócio ou gestor pode gerar tarefas';
  end if;

  insert into tarefas (cliente_id, obrigacao_id, titulo, departamento, responsavel_id, competencia, vencimento)
  select c.id, o.id,
         o.nome || ' - ' || coalesce(c.nome_fantasia, c.razao_social),
         o.departamento, c.responsavel_id, comp,
         -- dia do vencimento limitado ao último dia do mês
         least(
           (date_trunc('month', comp + case when o.mes_seguinte then interval '1 month' else interval '0' end)
             + (o.dia_vencimento - 1) * interval '1 day')::date,
           (date_trunc('month', comp + case when o.mes_seguinte then interval '1 month' else interval '0' end)
             + interval '1 month' - interval '1 day')::date
         )
  from clientes c
  join obrigacoes o on o.ativo and c.regime = any (o.regimes)
  where c.ativo
  on conflict (cliente_id, obrigacao_id, competencia) where obrigacao_id is not null do nothing;

  get diagnostics qtd = row_count;
  return qtd;
end $$;

-- Marca a data de conclusão automaticamente
create or replace function public.tarefa_marcar_conclusao()
returns trigger language plpgsql as $$
begin
  if new.status = 'concluida' and old.status is distinct from 'concluida' then
    new.concluida_em := now();
  elsif new.status <> 'concluida' then
    new.concluida_em := null;
  end if;
  return new;
end $$;

create trigger tarefa_conclusao before update of status on tarefas
for each row execute function public.tarefa_marcar_conclusao();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table perfis enable row level security;
alter table clientes enable row level security;
alter table cliente_usuarios enable row level security;
alter table obrigacoes enable row level security;
alter table tarefas enable row level security;
alter table documentos enable row level security;
alter table solicitacoes enable row level security;

-- Perfis: cada um vê o seu; a equipe vê todos; gestor altera
create policy perfis_ler on perfis for select using (id = auth.uid() or public.eh_equipe());
create policy perfis_gestor on perfis for update using (public.eh_gestor()) with check (public.eh_gestor());

-- Clientes: equipe vê e edita; cliente vê só a própria empresa; gestor exclui
create policy clientes_ler on clientes for select using (public.acessa_cliente(id));
create policy clientes_inserir on clientes for insert with check (public.eh_equipe());
create policy clientes_alterar on clientes for update using (public.eh_equipe()) with check (public.eh_equipe());
create policy clientes_excluir on clientes for delete using (public.eh_gestor());

create policy cliente_usuarios_ler on cliente_usuarios for select
  using (public.eh_equipe() or usuario_id = auth.uid());
create policy cliente_usuarios_gestor on cliente_usuarios for all
  using (public.eh_gestor()) with check (public.eh_gestor());

-- Obrigações: equipe lê, gestor mantém
create policy obrigacoes_ler on obrigacoes for select using (public.eh_equipe());
create policy obrigacoes_gestor on obrigacoes for all using (public.eh_gestor()) with check (public.eh_gestor());

-- Tarefas: só a equipe
create policy tarefas_ler on tarefas for select using (public.eh_equipe());
create policy tarefas_inserir on tarefas for insert with check (public.eh_equipe());
create policy tarefas_alterar on tarefas for update using (public.eh_equipe()) with check (public.eh_equipe());
create policy tarefas_excluir on tarefas for delete using (public.eh_gestor());

-- Documentos: equipe tudo; cliente lê os visíveis e envia os seus
create policy documentos_equipe on documentos for all using (public.eh_equipe()) with check (public.eh_equipe());
create policy documentos_cliente_ler on documentos for select
  using (visivel_cliente and public.acessa_cliente(cliente_id));
create policy documentos_cliente_enviar on documentos for insert
  with check (public.acessa_cliente(cliente_id) and categoria = 'enviado_pelo_cliente' and visivel_cliente);

-- Solicitações: equipe tudo; cliente lê e abre as suas
create policy solicitacoes_equipe on solicitacoes for all using (public.eh_equipe()) with check (public.eh_equipe());
create policy solicitacoes_cliente_ler on solicitacoes for select using (public.acessa_cliente(cliente_id));
create policy solicitacoes_cliente_abrir on solicitacoes for insert
  with check (public.acessa_cliente(cliente_id) and status = 'aberta' and resposta is null and origem = 'portal');

-- ---------------------------------------------------------------------------
-- Storage: bucket privado "documentos", pasta = id do cliente
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false)
on conflict (id) do nothing;

create policy documentos_storage_ler on storage.objects for select
  using (bucket_id = 'documentos' and public.acessa_cliente(((storage.foldername(name))[1])::uuid));
create policy documentos_storage_enviar on storage.objects for insert
  with check (bucket_id = 'documentos' and public.acessa_cliente(((storage.foldername(name))[1])::uuid));
create policy documentos_storage_excluir on storage.objects for delete
  using (bucket_id = 'documentos' and public.eh_equipe());
