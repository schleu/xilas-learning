-- xilas-learning — Migration 002 (SDD)
-- Adiciona horário da prova, tempo de realização da prova e critérios de desempate em concursos.

alter table public.concursos
  add column if not exists horario_prova text,
  add column if not exists tempo_prova text,
  add column if not exists criterios_desempate text;
