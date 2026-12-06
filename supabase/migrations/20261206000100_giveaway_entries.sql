-- Giveaways: a student registers once per giveaway, and an admin picks the winner from the
-- list at /admin/giveaway. The first one is the Christmas 2026 draw (₹400, entries close
-- at the end of 18 December, India time).

create table public.giveaway_entries (
  giveaway text not null check (giveaway ~ '^[a-z0-9-]{1,40}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (giveaway, user_id)
);
create index giveaway_entries_created_idx on public.giveaway_entries (giveaway, created_at);

-- Grants: start from nothing (Supabase grants everything by default).
revoke all on public.giveaway_entries from anon, authenticated;
grant all on public.giveaway_entries to service_role;
grant select, insert on public.giveaway_entries to authenticated;

alter table public.giveaway_entries enable row level security;

-- Students see and add only their own entry; admins see every entry.
create policy own_read on public.giveaway_entries for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy own_insert on public.giveaway_entries for insert to authenticated
  with check (user_id = (select auth.uid()));
