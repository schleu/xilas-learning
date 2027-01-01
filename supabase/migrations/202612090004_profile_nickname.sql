-- xilas-learning — Migration 007
-- Adiciona coluna nickname única (case-insensitive) em public.profiles
-- para cadastro e login apenas por nickname + senha.

alter table public.profiles
  add column if not exists nickname text;

-- Preenche nickname para perfis existentes normalizando display_name
update public.profiles
set nickname = left(
  lower(
    regexp_replace(
      regexp_replace(trim(display_name), '[^a-zA-Z0-9._-]+', '-', 'g'),
      '^[-._]+|[-._]+$',
      '',
      'g'
    )
  ),
  30
)
where nickname is null
  and length(
    regexp_replace(
      regexp_replace(trim(display_name), '[^a-zA-Z0-9._-]+', '-', 'g'),
      '^[-._]+|[-._]+$',
      '',
      'g'
    )
  ) >= 3;

-- Garante que auth.users.raw_user_meta_data contenha o nickname dos usuários existentes
update auth.users u
set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('nickname', p.nickname)
from public.profiles p
where p.id = u.id
  and p.nickname is not null
  and (
    u.raw_user_meta_data is null
    or nullif(trim(coalesce(u.raw_user_meta_data ->> 'nickname', '')), '') is null
  );

alter table public.profiles
  drop constraint if exists chk_profiles_nickname_format;

alter table public.profiles
  add constraint chk_profiles_nickname_format
  check (nickname is null or nickname ~ '^[a-z0-9][a-z0-9._-]{2,29}$');

create unique index if not exists idx_profiles_nickname_lower
  on public.profiles (lower(nickname))
  where nickname is not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nickname text;
begin
  v_nickname := nullif(lower(trim(coalesce(new.raw_user_meta_data ->> 'nickname', ''))), '');

  insert into public.profiles (id, nickname, display_name, avatar_url)
  values (
    new.id,
    v_nickname,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      v_nickname,
      split_part(coalesce(new.email, 'estudante'), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;
