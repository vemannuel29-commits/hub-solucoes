-- Meta interna: quantos dias antes do vencimento legal o escritório quer entregar
alter table obrigacoes add column if not exists meta_dias int not null default 0 check (meta_dias between 0 and 31);
