-- Portal do cliente: obrigações do mês (sem dados internos da equipe)
create or replace function public.portal_obrigacoes(p_cliente uuid, p_de date, p_ate date)
returns table (nome text, competencia date, vencimento date, entregue boolean, entregue_em timestamptz, recibo_id uuid)
language sql stable security definer set search_path = public as $$
  select coalesce(o.nome, t.titulo), t.competencia, t.vencimento, t.status = 'concluida', t.concluida_em,
         (select d.id from documentos d
           where d.tarefa_id = t.id and d.visivel_cliente
           order by d.criado_em desc limit 1)
    from tarefas t
    left join obrigacoes o on o.id = t.obrigacao_id
   where public.acessa_cliente(p_cliente)
     and t.cliente_id = p_cliente
     and t.obrigacao_id is not null
     and t.status <> 'cancelada'
     and t.vencimento between p_de and p_ate
   order by t.vencimento, 1
$$;
revoke all on function public.portal_obrigacoes(uuid, date, date) from public, anon;
grant execute on function public.portal_obrigacoes(uuid, date, date) to authenticated;
