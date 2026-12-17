-- Transferência de carteira entre colaboradores (desligamento, férias, redistribuição)
create or replace function public.transferir_carteira(
  p_de uuid,
  p_para uuid,
  p_clientes uuid[],
  p_processos boolean default true
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_clientes int := 0;
  n_obrigacoes int := 0;
  n_tarefas int := 0;
  n_processos int := 0;
  n_etapas int := 0;
begin
  if not public.eh_gestor() then
    raise exception 'Somente sócio ou gestor pode transferir carteira.' using errcode = 'P0001';
  end if;
  if p_de is null or p_para is null or p_de = p_para then
    raise exception 'Escolha colaboradores diferentes.' using errcode = 'P0001';
  end if;

  update clientes set responsavel_id = p_para
   where responsavel_id = p_de and id = any(p_clientes);
  get diagnostics n_clientes = row_count;

  update cliente_obrigacoes set responsavel_id = p_para
   where responsavel_id = p_de and cliente_id = any(p_clientes);
  get diagnostics n_obrigacoes = row_count;

  update tarefas set responsavel_id = p_para
   where responsavel_id = p_de and cliente_id = any(p_clientes)
     and status in ('pendente', 'em_andamento');
  get diagnostics n_tarefas = row_count;

  if p_processos then
    -- tarefas internas (sem cliente) acompanham os processos
    update tarefas set responsavel_id = p_para
     where responsavel_id = p_de and cliente_id is null
       and status in ('pendente', 'em_andamento');
    get diagnostics n_etapas = row_count;
    n_tarefas := n_tarefas + n_etapas;

    update processos set responsavel_id = p_para
     where responsavel_id = p_de and status = 'andamento';
    get diagnostics n_processos = row_count;

    update processo_etapas e set responsavel_id = p_para
      from processos p
     where p.id = e.processo_id and p.status = 'andamento'
       and e.responsavel_id = p_de and not e.feita;
    get diagnostics n_etapas = row_count;
  end if;

  return jsonb_build_object('clientes', n_clientes, 'obrigacoes', n_obrigacoes, 'tarefas', n_tarefas,
                            'processos', n_processos, 'etapas', n_etapas);
end;
$$;

revoke all on function public.transferir_carteira(uuid, uuid, uuid[], boolean) from public, anon;
grant execute on function public.transferir_carteira(uuid, uuid, uuid[], boolean) to authenticated;
