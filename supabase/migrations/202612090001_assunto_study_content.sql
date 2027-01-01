-- xilas-learning — Migration 004
-- Adiciona campos de material de estudo (resumo, conteúdo completo e referências) em assuntos.

alter table public.assuntos
  add column if not exists resumo text not null default '',
  add column if not exists conteudo_completo text not null default '',
  add column if not exists referencias jsonb not null default '[]'::jsonb;
