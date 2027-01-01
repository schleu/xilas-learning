-- xilas-learning — Migration 005
-- Flag em conteudos_programaticos para sinalizar itens que a IA (Antigravity) deve preparar.

alter table public.conteudos_programaticos
  add column if not exists preparar_ia boolean not null default false,
  add column if not exists preparar_ia_solicitado_em timestamptz;
