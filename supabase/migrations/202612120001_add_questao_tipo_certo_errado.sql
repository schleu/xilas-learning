-- xilas-learning — Migration 010
-- Adiciona tipo de questão 'certo_errado' (ex.: Cebraspe) em transação separada.
alter type public.questao_tipo add value if not exists 'certo_errado';
