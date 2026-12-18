-- Comprovante de recebimento dos arquivos pelo cliente + WhatsApp do escritório.

-- Dados do escritório (uma linha só). O WhatsApp é usado no portal do cliente.
create table if not exists escritorio (
  id boolean primary key default true check (id),
  whatsapp text
);
insert into escritorio (id) values (true) on conflict do nothing;
alter table escritorio enable row level security;
drop policy if exists escritorio_ler on escritorio;
create policy escritorio_ler on escritorio for select to authenticated using (true);
drop policy if exists escritorio_gestor on escritorio;
create policy escritorio_gestor on escritorio for update to authenticated using (public.eh_gestor()) with check (public.eh_gestor());

-- Quando o cliente abre/baixa um arquivo pelo portal
alter table documentos
  add column if not exists recebido_em timestamptz,
  add column if not exists recebido_por uuid references perfis (id) on delete set null,
  add column if not exists ultimo_acesso_em timestamptz,
  add column if not exists acessos_cliente int not null default 0;

create table if not exists documento_acessos (
  id bigint generated always as identity primary key,
  documento_id uuid not null references documentos (id) on delete cascade,
  usuario_id uuid references perfis (id) on delete set null,
  acessado_em timestamptz not null default now()
);
create index if not exists documento_acessos_doc_idx on documento_acessos (documento_id, acessado_em);
alter table documento_acessos enable row level security;
drop policy if exists documento_acessos_equipe on documento_acessos;
create policy documento_acessos_equipe on documento_acessos for select to authenticated using (public.eh_equipe());

-- Registra o acesso. Só conta quando quem abre é usuário cliente da empresa.
create or replace function public.registrar_acesso_documento(p_doc uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cliente uuid;
begin
  if coalesce((select papel::text from perfis where id = auth.uid()), '') <> 'cliente' then return; end if;
  select cliente_id into v_cliente from documentos where id = p_doc and visivel_cliente;
  if v_cliente is null or not public.acessa_cliente(v_cliente) then return; end if;
  insert into documento_acessos (documento_id, usuario_id) values (p_doc, auth.uid());
  update documentos
     set recebido_em = coalesce(recebido_em, now()),
         recebido_por = coalesce(recebido_por, auth.uid()),
         ultimo_acesso_em = now(),
         acessos_cliente = acessos_cliente + 1
   where id = p_doc;
end $$;
revoke all on function public.registrar_acesso_documento(uuid) from public, anon;
grant execute on function public.registrar_acesso_documento(uuid) to authenticated;

select 'ok' as resultado;
