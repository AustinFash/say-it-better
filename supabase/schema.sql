-- Say it better: everything the database needs. Run it once in Supabase's SQL editor.
begin;

-- Kept out of the public API: who is invited, the limits, and the daily counts.
create schema private;
revoke all on schema private from public;

create table private.invites (
  email text primary key check (email = lower(trim(email)))
);

create table private.limits (
  only_row boolean primary key default true check (only_row),
  -- Requests to Claude a day. One round uses two or three.
  per_person int not null default 60,
  everyone int not null default 300
);
insert into private.limits default values;

create table private.usage (
  email text not null,
  day date not null,
  requests int not null,
  primary key (email, day)
);

-- What people save: their settings and own challenges ('main') and their history ('rounds').
create table public.docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  list text not null check (list in ('main', 'rounds')),
  id text not null check (length(id) between 1 and 80),
  data jsonb not null check (octet_length(data::text) <= 262144),
  created_at timestamptz not null default now(),
  primary key (user_id, list, id)
);
create index docs_newest on public.docs (user_id, list, created_at desc);

-- The email of whoever is asking, if they have proved it is theirs.
create function private.my_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null
$$;

create function public.is_invited() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.invites where email = private.my_email())
$$;

-- Counts one request to Claude, or says why not.
create function public.take_turn() returns text
language plpgsql security definer set search_path = '' as $$
declare
  me text := private.my_email();
  today date := (now() at time zone 'utc')::date;
  cap private.limits;
  used int;
begin
  if not public.is_invited() then return 'not_invited'; end if;
  -- One at a time, so requests sent together cannot slip past a limit.
  perform pg_advisory_xact_lock(hashtext('say-it-better-usage'));
  select * into cap from private.limits;
  delete from private.usage where day < today - 7;
  select requests into used from private.usage where email = me and day = today;
  if coalesce(used, 0) >= cap.per_person then return 'daily_limit'; end if;
  if (select coalesce(sum(requests), 0) from private.usage where day = today) >= cap.everyone then return 'everyone_limit'; end if;
  insert into private.usage values (me, today, 1)
    on conflict (email, day) do update set requests = private.usage.requests + 1;
  return 'ok';
end
$$;

-- Deletes the person's sign-in, and everything they saved with it.
create function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

-- People can only ever see and change their own rows. Saving also needs an invite.
alter table public.docs enable row level security;
alter table private.invites enable row level security;
alter table private.limits enable row level security;
alter table private.usage enable row level security;

create policy "read your own" on public.docs for select to authenticated
  using (user_id = (select auth.uid()));
create policy "add your own" on public.docs for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_invited()));
create policy "change your own" on public.docs for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_invited()));
create policy "delete your own" on public.docs for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.docs from public, anon, authenticated;
grant select, insert, update, delete on public.docs to authenticated;
revoke execute on function private.my_email(), public.is_invited(), public.take_turn(), public.delete_my_account() from public, anon;
grant execute on function public.is_invited(), public.take_turn(), public.delete_my_account() to authenticated;

commit;
