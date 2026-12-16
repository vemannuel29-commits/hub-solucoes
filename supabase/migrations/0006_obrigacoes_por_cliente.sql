-- Obrigações acessórias de cada cliente (aba Obrigações no cadastro do cliente)
-- Sem linha para a obrigação: vale o padrão pelo regime tributário.
create table if not exists cliente_obrigacoes (
  cliente_id uuid not null references clientes (id) on delete cascade,
  obrigacao_id uuid not null references obrigacoes (id) on delete cascade,
  ativo boolean not null default true,
  responsavel_id uuid references perfis (id) on delete set null,
  primary key (cliente_id, obrigacao_id)
);
alter table cliente_obrigacoes enable row level security;
drop policy if exists cliente_obrigacoes_equipe on cliente_obrigacoes;
create policy cliente_obrigacoes_equipe on cliente_obrigacoes for all using (public.eh_equipe()) with check (public.eh_equipe());

-- Geração mensal passa a respeitar a configuração de cada cliente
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
         o.departamento, coalesce(co.responsavel_id, c.responsavel_id), comp,
         least(
           (date_trunc('month', comp + case when o.mes_seguinte then interval '1 month' else interval '0' end)
             + (o.dia_vencimento - 1) * interval '1 day')::date,
           (date_trunc('month', comp + case when o.mes_seguinte then interval '1 month' else interval '0' end)
             + interval '1 month' - interval '1 day')::date
         )
  from clientes c
  join obrigacoes o on o.ativo
  left join cliente_obrigacoes co on co.cliente_id = c.id and co.obrigacao_id = o.id
  where c.ativo and coalesce(co.ativo, c.regime = any (o.regimes))
  on conflict (cliente_id, obrigacao_id, competencia) where obrigacao_id is not null do nothing;

  get diagnostics qtd = row_count;
  return qtd;
end $$;
