-- Baixa automática de tarefas a partir dos arquivos do Google Drive

-- Palavras do nome do arquivo que identificam cada obrigação (ex.: PGDASD-DAS)
alter table obrigacoes add column if not exists palavras_drive text[] not null default '{}';
update obrigacoes set palavras_drive = '{PGDASD-DAS}' where nome = 'DAS - Simples Nacional' and palavras_drive = '{}';
update obrigacoes set palavras_drive = '{PGMEI}' where nome = 'DAS-MEI' and palavras_drive = '{}';

-- Arquivo que comprovou a entrega
alter table tarefas
  add column if not exists arquivo_url text,
  add column if not exists arquivo_nome text;

-- Arquivos já lidos (evita processar de novo) e resultado de cada um
create table if not exists drive_arquivos (
  arquivo_id text primary key,
  nome text not null,
  caminho text,
  criado_drive timestamptz,
  tarefa_id uuid references tarefas (id) on delete set null,
  resultado text not null,
  processado_em timestamptz not null default now()
);
alter table drive_arquivos enable row level security;
drop policy if exists drive_arquivos_equipe on drive_arquivos;
create policy drive_arquivos_equipe on drive_arquivos for select using (public.eh_equipe());

-- Conclusão: respeita a data informada (data do arquivo no Drive); senão usa agora
create or replace function public.tarefa_marcar_conclusao()
returns trigger language plpgsql as $$
begin
  if new.status = 'concluida' and old.status is distinct from 'concluida' then
    new.concluida_em := coalesce(new.concluida_em, now());
  elsif new.status <> 'concluida' then
    new.concluida_em := null;
  end if;
  return new;
end $$;
