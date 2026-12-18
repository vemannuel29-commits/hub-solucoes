-- Vencimento em dia não útil: antecipa ou prorroga conforme a obrigação
alter table obrigacoes add column if not exists ajuste_dia_util text not null default 'antecipa'
  check (ajuste_dia_util in ('antecipa', 'prorroga', 'nenhum'));

update obrigacoes set ajuste_dia_util = 'prorroga' where nome in ('DAS - Simples Nacional', 'DAS-MEI');
update obrigacoes set ajuste_dia_util = 'nenhum' where nome ilike 'Concilia%';

-- Feriados extras (estaduais/municipais ou pontuais), além dos nacionais calculados
create table if not exists feriados (
  data date primary key,
  nome text not null
);
alter table feriados enable row level security;
drop policy if exists feriados_ler on feriados;
drop policy if exists feriados_gestor on feriados;
create policy feriados_ler on feriados for select using (public.eh_equipe());
create policy feriados_gestor on feriados for all using (public.eh_gestor()) with check (public.eh_gestor());

-- Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher)
create or replace function public.pascoa(ano int) returns date
language plpgsql immutable as $$
declare a int; b int; c int; d int; e int; f int; g int; h int; i int; k int; l int; m int; mes int; dia int;
begin
  a := ano % 19; b := ano / 100; c := ano % 100; d := b / 4; e := b % 4;
  f := (b + 8) / 25; g := (b - f + 1) / 3; h := (19 * a + b - d - g + 15) % 30;
  i := c / 4; k := c % 4; l := (32 + 2 * e + 2 * i - h - k) % 7; m := (a + 11 * h + 22 * l) / 451;
  mes := (h + l - 7 * m + 114) / 31; dia := ((h + l - 7 * m + 114) % 31) + 1;
  return make_date(ano, mes, dia);
end $$;

-- Dia útil: não é sábado/domingo, feriado nacional, Carnaval, Sexta-feira Santa, Corpus Christi,
-- Dia do Piauí (19/10) nem data cadastrada em feriados
create or replace function public.eh_dia_util(d date) returns boolean
language plpgsql stable set search_path = public as $$
declare p date := public.pascoa(extract(year from d)::int); md text := to_char(d, 'MM-DD');
begin
  if extract(isodow from d) in (6, 7) then return false; end if;
  if md in ('01-01', '04-21', '05-01', '09-07', '10-12', '10-19', '11-02', '11-15', '11-20', '12-25') then return false; end if;
  if d in (p - 48, p - 47, p - 2, p + 60) then return false; end if;
  if exists (select 1 from feriados f where f.data = d) then return false; end if;
  return true;
end $$;

create or replace function public.ajustar_dia_util(d date, modo text) returns date
language plpgsql stable set search_path = public as $$
declare r date := d;
begin
  if modo = 'nenhum' then return d; end if;
  while not public.eh_dia_util(r) loop
    r := r + case when modo = 'prorroga' then 1 else -1 end;
  end loop;
  return r;
end $$;

-- Vencimento legal "cru" (dia fixo, limitado ao último dia do mês)
create or replace function public.vencimento_bruto(comp date, dia int, mes_seguinte boolean) returns date
language sql immutable as $$
  select least(
    (date_trunc('month', comp + case when mes_seguinte then interval '1 month' else interval '0' end) + (dia - 1) * interval '1 day')::date,
    (date_trunc('month', comp + case when mes_seguinte then interval '1 month' else interval '0' end) + interval '1 month' - interval '1 day')::date
  )
$$;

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
         public.ajustar_dia_util(public.vencimento_bruto(comp, o.dia_vencimento, o.mes_seguinte), o.ajuste_dia_util)
  from clientes c
  join obrigacoes o on o.ativo
  left join cliente_obrigacoes co on co.cliente_id = c.id and co.obrigacao_id = o.id
  where c.ativo and coalesce(co.ativo, c.regime = any (o.regimes))
  on conflict (cliente_id, obrigacao_id, competencia) where obrigacao_id is not null do nothing;
  get diagnostics qtd = row_count;
  return qtd;
end $$;
revoke all on function public.gerar_tarefas_nucleo(date) from public, anon, authenticated;

-- Recalcula o vencimento das tarefas em aberto já geradas
update tarefas t
   set vencimento = public.ajustar_dia_util(public.vencimento_bruto(t.competencia, o.dia_vencimento, o.mes_seguinte), o.ajuste_dia_util)
  from obrigacoes o
 where o.id = t.obrigacao_id and t.competencia is not null and t.status in ('pendente', 'em_andamento');
