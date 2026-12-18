-- Prazo por "N-ésimo dia útil" e por quantidade de meses após a competência
alter table obrigacoes add column if not exists meses_apos int not null default 1 check (meses_apos between 0 and 3);
alter table obrigacoes add column if not exists dia_util boolean not null default false;
update obrigacoes set meses_apos = case when mes_seguinte then 1 else 0 end;

-- EFD Contribuições: 10º dia útil do 2º mês subsequente
update obrigacoes set dia_vencimento = 10, dia_util = true, meses_apos = 2 where nome = 'EFD Contribuições';

-- N-ésimo dia útil do mês
create or replace function public.dia_util_do_mes(mes date, n int) returns date
language plpgsql stable set search_path = public as $$
declare d date := date_trunc('month', mes)::date; c int := 0;
begin
  loop
    if public.eh_dia_util(d) then
      c := c + 1;
      if c >= n then return d; end if;
    end if;
    d := d + 1;
  end loop;
end $$;

create or replace function public.vencimento_obrigacao(comp date, o obrigacoes) returns date
language plpgsql stable set search_path = public as $$
declare base date := (date_trunc('month', comp) + make_interval(months => o.meses_apos))::date;
begin
  if o.dia_util then return public.dia_util_do_mes(base, o.dia_vencimento); end if;
  return public.ajustar_dia_util(
    least((base + (o.dia_vencimento - 1))::date, (base + interval '1 month' - interval '1 day')::date),
    o.ajuste_dia_util);
end $$;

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
         public.vencimento_obrigacao(comp, o)
  from clientes c
  join obrigacoes o on o.ativo
  left join cliente_obrigacoes co on co.cliente_id = c.id and co.obrigacao_id = o.id
  where c.ativo and coalesce(co.ativo, c.regime = any (o.regimes))
  on conflict (cliente_id, obrigacao_id, competencia) where obrigacao_id is not null do nothing;
  get diagnostics qtd = row_count;
  return qtd;
end $$;
revoke all on function public.gerar_tarefas_nucleo(date) from public, anon, authenticated;

-- Recalcula tarefas em aberto
update tarefas t set vencimento = public.vencimento_obrigacao(t.competencia, o)
  from obrigacoes o
 where o.id = t.obrigacao_id and t.competencia is not null and t.status in ('pendente', 'em_andamento');
