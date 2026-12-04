-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Each user gets exactly one row that holds their synced data. Row-level security makes sure
-- nobody can read or change anyone else's row.

create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  rev        bigint      not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

create policy "read own data"   on public.user_data for select using (auth.uid() = user_id);
create policy "insert own data" on public.user_data for insert with check (auth.uid() = user_id);
create policy "update own data" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own data" on public.user_data for delete using (auth.uid() = user_id);

-- Newer Supabase projects need these explicit permissions so signed-in users can reach the table.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;

-- Also set Authentication -> URL Configuration -> Site URL to the app address so email links return to the app.
-- For testing without email confirmation: Authentication -> Providers -> Email -> turn off "Confirm email".
