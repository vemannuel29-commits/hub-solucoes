-- Processos internos (abertura de empresa, alteração, baixa...) com checklist de etapas
create table if not exists processo_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  descricao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists processo_modelo_etapas (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references processo_modelos (id) on delete cascade,
  ordem int not null,
  titulo text not null,
  prazo_dias int not null default 0 -- dias a partir do início do processo
);

create table if not exists processos (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid references processo_modelos (id) on delete set null,
  titulo text not null,
  cliente_id uuid references clientes (id) on delete cascade,
  interessado text, -- quando ainda não é cliente (ex.: abertura)
  responsavel_id uuid references perfis (id) on delete set null,
  status text not null default 'andamento' check (status in ('andamento', 'concluido', 'cancelado')),
  inicio date not null default current_date,
  observacoes text,
  criado_em timestamptz not null default now(),
  concluido_em timestamptz
);

create table if not exists processo_etapas (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references processos (id) on delete cascade,
  ordem int not null,
  titulo text not null,
  prazo date,
  responsavel_id uuid references perfis (id) on delete set null,
  feita boolean not null default false,
  feita_em timestamptz,
  feita_por uuid references perfis (id) on delete set null,
  observacao text
);
create index if not exists processo_etapas_processo on processo_etapas (processo_id, ordem);

alter table processo_modelos enable row level security;
alter table processo_modelo_etapas enable row level security;
alter table processos enable row level security;
alter table processo_etapas enable row level security;

drop policy if exists pm_ler on processo_modelos;
drop policy if exists pm_gestor on processo_modelos;
create policy pm_ler on processo_modelos for select using (public.eh_equipe());
create policy pm_gestor on processo_modelos for all using (public.eh_gestor()) with check (public.eh_gestor());
drop policy if exists pme_ler on processo_modelo_etapas;
drop policy if exists pme_gestor on processo_modelo_etapas;
create policy pme_ler on processo_modelo_etapas for select using (public.eh_equipe());
create policy pme_gestor on processo_modelo_etapas for all using (public.eh_gestor()) with check (public.eh_gestor());
drop policy if exists processos_equipe on processos;
drop policy if exists processos_excluir on processos;
drop policy if exists processos_inserir on processos;
drop policy if exists processos_alterar on processos;
create policy processos_equipe on processos for select using (public.eh_equipe());
create policy processos_inserir on processos for insert with check (public.eh_equipe());
create policy processos_alterar on processos for update using (public.eh_equipe()) with check (public.eh_equipe());
create policy processos_excluir on processos for delete using (public.eh_gestor());
drop policy if exists pe_equipe on processo_etapas;
create policy pe_equipe on processo_etapas for all using (public.eh_equipe()) with check (public.eh_equipe());

-- Modelo sugerido (revisar com o escritório)
insert into processo_modelos (nome, descricao)
values ('Abertura de empresa', 'Sugestão inicial para abertura no Piauí. Revise as etapas e prazos conforme a rotina do escritório.')
on conflict (nome) do nothing;

insert into processo_modelo_etapas (modelo_id, ordem, titulo, prazo_dias)
select m.id, e.ordem, e.titulo, e.prazo
from processo_modelos m,
(values
  (1, 'Reunião com o cliente: sócios, atividades, capital social e endereço', 0),
  (2, 'Receber documentos dos sócios (RG/CNH, CPF, comprovante de endereço, estado civil)', 1),
  (3, 'Definir natureza jurídica, CNAEs e regime tributário', 2),
  (4, 'Consulta de viabilidade (nome e endereço) na REDESIM / JUCEPI', 3),
  (5, 'Consulta de uso do solo na Prefeitura, se exigida', 4),
  (6, 'Preencher o DBE (Coleta Web da Receita Federal)', 5),
  (7, 'Elaborar contrato social / requerimento de empresário', 5),
  (8, 'Colher assinaturas (gov.br ou certificado digital)', 7),
  (9, 'Protocolar na JUCEPI e pagar a taxa', 8),
  (10, 'CNPJ emitido: conferir cartão CNPJ e QSA', 12),
  (11, 'Inscrição estadual na SEFAZ-PI (se comércio/indústria)', 14),
  (12, 'Inscrição municipal e alvará de funcionamento', 18),
  (13, 'Licenças conforme a atividade (Vigilância Sanitária, Bombeiros, ambiental)', 25),
  (14, 'Opção pelo Simples Nacional dentro do prazo legal (conferir prazo na Res. CGSN 140/2018)', 20),
  (15, 'Certificado digital e-CNPJ', 15),
  (16, 'Cadastrar no Fortes e no Hub (cliente, regime e obrigações)', 20),
  (17, 'Entregar ao cliente os documentos da empresa e orientações iniciais', 25)
) as e(ordem, titulo, prazo)
where m.nome = 'Abertura de empresa'
  and not exists (select 1 from processo_modelo_etapas x where x.modelo_id = m.id);
