-- Controle de certificados digitais por cliente (sem guardar senha nem arquivo)
create table if not exists certificados (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  tipo text not null default 'e-CNPJ A1' check (tipo in ('e-CNPJ A1', 'e-CNPJ A3', 'e-CPF A1', 'e-CPF A3')),
  titular text,
  emissora text,
  validade date not null,
  local text,
  observacoes text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists certificados_validade on certificados (validade) where ativo;
alter table certificados enable row level security;
drop policy if exists certificados_equipe on certificados;
create policy certificados_equipe on certificados for all using (public.eh_equipe()) with check (public.eh_equipe());

-- Mantém clientes.certificado_validade (usada na lista de clientes) igual ao certificado mais próximo de vencer
create or replace function public.sincronizar_certificado_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cid uuid := coalesce(new.cliente_id, old.cliente_id);
begin
  update clientes set certificado_validade = (
    select coalesce(min(validade) filter (where validade >= current_date), max(validade))
    from certificados where cliente_id = cid and ativo
  ) where id = cid;
  return null;
end $$;
drop trigger if exists certificados_sincronizar on certificados;
create trigger certificados_sincronizar after insert or update or delete on certificados
  for each row execute function public.sincronizar_certificado_cliente();

-- Traz o que já estava no cadastro do cliente
insert into certificados (cliente_id, tipo, validade)
select id, 'e-CNPJ A1', certificado_validade from clientes c
where certificado_validade is not null and not exists (select 1 from certificados x where x.cliente_id = c.id);
