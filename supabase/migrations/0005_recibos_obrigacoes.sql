-- Recibos das obrigações acessórias (SPED, EFD ICMS/IPI, DCTFWeb...) anexados por cliente
alter table documentos drop constraint if exists documentos_categoria_check;
alter table documentos add constraint documentos_categoria_check
  check (categoria in ('guia', 'recibo', 'certidao', 'contrato', 'folha', 'balancete', 'enviado_pelo_cliente', 'outros'));

alter table documentos
  add column if not exists obrigacao_id uuid references obrigacoes (id) on delete set null,
  add column if not exists tarefa_id uuid references tarefas (id) on delete set null;

create index if not exists documentos_recibos_idx on documentos (categoria, competencia);
