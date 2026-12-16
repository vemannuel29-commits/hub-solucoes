-- Validação dos PDFs de recibo e baixa de obrigação só pelo PDF validado
alter table documentos add column if not exists hash_sha256 text;
alter table documentos add column if not exists validacao jsonb;
create index if not exists documentos_hash on documentos (hash_sha256);

-- Colaborador só conclui tarefa de obrigação com PDF aprovado ligado a ela.
-- Sócio/gestor podem concluir manualmente; rotinas do servidor (sem usuário) também.
create or replace function public.tarefa_exige_pdf() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'concluida' and old.status is distinct from 'concluida'
     and new.obrigacao_id is not null
     and auth.uid() is not null
     and not public.eh_gestor()
     and not exists (
       select 1 from documentos d
       where d.tarefa_id = new.id
         and new.arquivo_url = '/arquivo/' || d.id::text
         and d.validacao ->> 'resultado' = 'aprovado'
     ) then
    raise exception 'A baixa desta obrigação só pode ser feita anexando o PDF original do recibo na aba Arquivos.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists tarefas_exige_pdf on tarefas;
create trigger tarefas_exige_pdf before update on tarefas
  for each row execute function public.tarefa_exige_pdf();
