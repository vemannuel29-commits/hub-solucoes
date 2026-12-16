-- Obrigações iniciais (modelo). Confira os prazos com a legislação vigente e
-- ajuste pela tela de Obrigações. Dia que cair em fim de semana ou feriado não é ajustado.
insert into obrigacoes (nome, departamento, regimes, dia_vencimento, mes_seguinte) values
  ('DAS - Simples Nacional', 'fiscal', '{Simples Nacional}', 20, true),
  ('DAS-MEI', 'fiscal', '{MEI}', 20, true),
  ('Fechamento da folha de pagamento', 'pessoal', '{Simples Nacional,Lucro Presumido,Lucro Real}', 5, true),
  ('eSocial - fechamento dos eventos periódicos', 'pessoal', '{Simples Nacional,Lucro Presumido,Lucro Real}', 15, true),
  ('EFD-Reinf', 'fiscal', '{Simples Nacional,Lucro Presumido,Lucro Real}', 15, true),
  ('DCTFWeb', 'fiscal', '{Simples Nacional,Lucro Presumido,Lucro Real}', 15, true),
  ('FGTS Digital', 'pessoal', '{Simples Nacional,Lucro Presumido,Lucro Real}', 20, true),
  ('PIS e COFINS', 'fiscal', '{Lucro Presumido,Lucro Real}', 25, true),
  ('Conciliação bancária e lançamentos contábeis', 'contabil', '{Simples Nacional,Lucro Presumido,Lucro Real}', 30, true);
