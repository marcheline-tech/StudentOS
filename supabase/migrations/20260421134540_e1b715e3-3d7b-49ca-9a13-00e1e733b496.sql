
create table if not exists public.lifetime_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  slug text not null unique,
  display_name text,
  plan text not null default 'lifetime',
  purchased_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lifetime_cards_user_id_idx on public.lifetime_cards(user_id);

alter table public.lifetime_cards enable row level security;

-- Public read by slug (anyone with the link). Slug is a random unguessable id.
create policy "Anyone can view lifetime cards"
  on public.lifetime_cards
  for select
  using (true);

create policy "Owners can insert their own card"
  on public.lifetime_cards
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Owners can update their own card"
  on public.lifetime_cards
  for update
  to authenticated
  using (auth.uid() = user_id);

create policy "Owners can delete their own card"
  on public.lifetime_cards
  for delete
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.lifetime_cards_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists lifetime_cards_set_updated_at on public.lifetime_cards;
create trigger lifetime_cards_set_updated_at
  before update on public.lifetime_cards
  for each row
  execute function public.lifetime_cards_set_updated_at();
