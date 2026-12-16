-- Protocolo de encerramento dos atendimentos (portal e WhatsApp)
create sequence if not exists protocolo_seq;

alter table solicitacoes
  add column if not exists protocolo text unique,
  add column if not exists fechado_em timestamptz,
  add column if not exists fechado_por uuid references perfis (id) on delete set null,
  add column if not exists tarefa_id uuid references tarefas (id) on delete set null;

-- Ao encerrar, gera o protocolo AAAAMMDD-00001 e registra quem encerrou
create or replace function public.solicitacao_protocolo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'fechada' and new.protocolo is null then
    new.protocolo := to_char(now() at time zone 'America/Fortaleza', 'YYYYMMDD') || '-' || lpad(nextval('protocolo_seq')::text, 5, '0');
    new.fechado_em := now();
    new.fechado_por := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists solicitacoes_protocolo on solicitacoes;
create trigger solicitacoes_protocolo
  before insert or update of status on solicitacoes
  for each row execute function public.solicitacao_protocolo();
