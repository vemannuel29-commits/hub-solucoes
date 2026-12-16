-- Modelos sugeridos: alteração contratual e extinção (baixa) de empresa
insert into processo_modelos (nome, descricao) values
  ('Alteração contratual', 'Sugestão inicial para alterações (sócios, endereço, atividade, capital, nome). Revise conforme a rotina do escritório.'),
  ('Extinção de empresa', 'Sugestão inicial para baixa. A baixa não depende de quitação de débitos (LC 123/2006, art. 9º), mas os débitos continuam com os sócios.')
on conflict (nome) do nothing;

insert into processo_modelo_etapas (modelo_id, ordem, titulo, prazo_dias)
select m.id, e.ordem, e.titulo, e.prazo
from processo_modelos m,
(values
  (1, 'Reunião com o cliente: definir as alterações (sócios, endereço, CNAE, capital, nome)', 0),
  (2, 'Receber documentos (sócios que entram ou saem, comprovante do novo endereço)', 1),
  (3, 'Consulta de viabilidade na REDESIM / JUCEPI (se mudar nome, endereço ou atividade)', 2),
  (4, 'Consulta de uso do solo na Prefeitura, se mudar endereço ou atividade', 3),
  (5, 'Verificar impacto no Simples Nacional (CNAE vedado, sócios com outras empresas)', 3),
  (6, 'Preencher o DBE de alteração (Coleta Web da Receita Federal)', 4),
  (7, 'Elaborar a alteração contratual (com consolidação, se for o caso)', 4),
  (8, 'Colher assinaturas (gov.br ou certificado digital)', 6),
  (9, 'Protocolar na JUCEPI e pagar a taxa', 7),
  (10, 'Conferir o deferimento e o cartão CNPJ/QSA atualizados', 11),
  (11, 'Atualizar a inscrição estadual na SEFAZ-PI, se necessário', 13),
  (12, 'Atualizar a inscrição municipal e o alvará', 15),
  (13, 'Atualizar licenças (Vigilância Sanitária, Bombeiros, ambiental), se necessário', 20),
  (14, 'Novo certificado digital, se mudou razão social ou responsável', 15),
  (15, 'Atualizar cadastro no Fortes e no Hub (sócios, CNAE, regime e obrigações)', 15),
  (16, 'Entregar ao cliente os documentos atualizados', 18)
) as e(ordem, titulo, prazo)
where m.nome = 'Alteração contratual'
  and not exists (select 1 from processo_modelo_etapas x where x.modelo_id = m.id);

insert into processo_modelo_etapas (modelo_id, ordem, titulo, prazo_dias)
select m.id, e.ordem, e.titulo, e.prazo
from processo_modelos m,
(values
  (1, 'Reunião com o cliente: confirmar o encerramento e a data de extinção', 0),
  (2, 'Levantar débitos e pendências (Receita, PGFN, SEFAZ-PI, Prefeitura, FGTS)', 2),
  (3, 'Verificar declarações em atraso (PGDAS-D/DEFIS, DCTFWeb, EFD, SPED, eSocial)', 3),
  (4, 'Rescisão dos empregados, eSocial e FGTS Digital, se houver', 10),
  (5, 'Estoque final e notas fiscais pendentes (ICMS sobre estoque na SEFAZ-PI, se devido)', 10),
  (6, 'Encerramento contábil: balanço de encerramento e livros', 12),
  (7, 'Elaborar o distrato social / requerimento de extinção', 7),
  (8, 'Colher assinaturas (gov.br ou certificado digital)', 9),
  (9, 'Preencher o DBE de baixa e protocolar na REDESIM / JUCEPI', 10),
  (10, 'Conferir a baixa do CNPJ na Receita Federal', 15),
  (11, 'Baixa da inscrição estadual na SEFAZ-PI', 18),
  (12, 'Baixa da inscrição municipal e do alvará', 20),
  (13, 'Declarações de extinção / situação especial conforme o regime (conferir prazos)', 30),
  (14, 'Baixa de licenças; revogar procurações e certificado digital', 25),
  (15, 'Inativar o cliente no Fortes e no Hub', 30),
  (16, 'Entregar ao cliente os comprovantes de baixa e orientar sobre a guarda dos documentos', 30)
) as e(ordem, titulo, prazo)
where m.nome = 'Extinção de empresa'
  and not exists (select 1 from processo_modelo_etapas x where x.modelo_id = m.id);
