-- xilas-learning — Migration 006
-- Adiciona código interno opcional em assuntos (ex.: cb-01, mat-01) sem precisar exibir no título.

alter table public.assuntos
  add column if not exists codigo text;

create index if not exists idx_assuntos_materia_codigo
  on public.assuntos(materia_id, codigo)
  where codigo is not null;
