-- Sanverse: run this once in the SQL Editor of the Supabase project. Running it again does no harm.

-- What each player has: progress and characters, as the game keeps them.
create table if not exists public.saves (
  id uuid primary key references auth.users (id) on delete cascade,
  save jsonb not null check (octet_length(save::text) < 200000),
  -- Goes up with every save, so that an older device cannot write over what a newer one saved.
  rev integer not null default 1,
  saved_at timestamptz not null default now()
);

-- Players that are something special. Nobody can write to this from the game, only the owner of the project in the dashboard.
create table if not exists public.special_players (
  id uuid primary key references auth.users (id) on delete cascade,
  plays_as text check (plays_as in ('blue')),
  is_developer boolean not null default false
);

alter table public.saves enable row level security;
alter table public.special_players enable row level security;

revoke all on public.saves, public.special_players from anon, authenticated;
grant select on public.saves, public.special_players to authenticated;
grant insert (id, save, rev), update (save, rev) on public.saves to authenticated;

drop policy if exists "Players see their own save" on public.saves;
create policy "Players see their own save" on public.saves
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Players start their own save" on public.saves;
create policy "Players start their own save" on public.saves
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "Players change their own save" on public.saves;
create policy "Players change their own save" on public.saves
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "Players see what they are themselves" on public.special_players;
create policy "Players see what they are themselves" on public.special_players
  for select to authenticated using ((select auth.uid()) = id);

create or replace function public.note_save_time() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.saved_at := now();
  return new;
end;
$$;
drop trigger if exists note_save_time on public.saves;
create trigger note_save_time before update on public.saves
  for each row execute function public.note_save_time();
