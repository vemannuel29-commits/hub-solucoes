-- Geração automática das obrigações de cada cliente, todo mês, a partir de jan/2027
create extension if not exists pg_cron;

-- Núcleo da geração (sem checagem de usuário). Não fica exposto na API.
create or replace function public.gerar_tarefas_nucleo(p_competencia date)
returns int language plpgsql security definer set search_path = public as $$
declare
  comp date := date_trunc('month', p_competencia)::date;
  qtd int;
begin
  insert into tarefas (cliente_id, obrigacao_id, titulo, departamento, responsavel_id, competencia, vencimento)
  select c.id, o.id,
         o.nome || ' - ' || c.razao_social,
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
revoke all on function public.gerar_tarefas_nucleo(date) from public, anon, authenticated;

-- Botão "Gerar tarefas do mês" (sócio/gestor) continua igual
create or replace function public.gerar_tarefas_competencia(p_competencia date)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_gestor() then
    raise exception 'Apenas sócio ou gestor pode gerar tarefas';
  end if;
  return public.gerar_tarefas_nucleo(p_competencia);
end $$;

-- Rotina diária: gera a competência do mês corrente (a partir de jan/2027).
-- Rodar todo dia pega também clientes e obrigações cadastrados no meio do mês;
-- o que já existe não é duplicado.
create or replace function public.gerar_tarefas_automatico()
returns int language plpgsql security definer set search_path = public as $$
declare
  comp date := date_trunc('month', (now() at time zone 'America/Fortaleza'))::date;
begin
  if comp < date '2027-01-01' then
    return 0;
  end if;
  return public.gerar_tarefas_nucleo(comp);
end $$;
revoke all on function public.gerar_tarefas_automatico() from public, anon, authenticated;

select cron.unschedule('gerar-obrigacoes') where exists (select 1 from cron.job where jobname = 'gerar-obrigacoes');
select cron.schedule('gerar-obrigacoes', '0 9 * * *', 'select public.gerar_tarefas_automatico()');
