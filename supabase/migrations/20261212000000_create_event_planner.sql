-- Event planner tables. Every row belongs to the organizer who created it
-- (user_id), and row level security keeps each organizer to their own rows.
-- Run this whole file once in the Supabase SQL Editor.

-- ---------- Events ----------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  type text not null check (type in ('funeral', 'first_birth', 'ocheraol', 'general')),
  title text not null check (char_length(title) between 1 and 120),
  event_date date,
  host_family text check (char_length(host_family) <= 120),
  guest_count integer not null default 100 check (guest_count between 0 and 100000),
  days integer not null default 1 check (days between 1 and 30),
  contingency_pct numeric(5, 2) not null default 10 check (contingency_pct between 0 and 100),
  status text not null default 'planning' check (status in ('planning', 'closed'))
);

-- ---------- Family groups (sides, clans, villages, in-laws…) ----------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 80),
  unique (user_id, name)
);

-- ---------- Contributors (people), shared across events so history works ----------
create table public.contributors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  group_id uuid references public.groups (id) on delete set null
);

-- ---------- Vendors (sample directory + organizers' own) ----------
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  -- null for the shared sample vendors
  user_id uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  category text not null,
  unit_price numeric(10, 2) not null default 0 check (unit_price >= 0),
  unit text not null default 'flat' check (unit in ('flat', 'per_guest', 'per_day', 'per_guest_per_day')),
  contact text check (char_length(contact) <= 200),
  is_sample boolean not null default false
);

-- ---------- Budget line items ----------
create table public.line_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  event_id uuid not null references public.events (id) on delete cascade,
  category text not null default 'Other',
  name text not null check (char_length(name) between 1 and 120),
  vendor_id uuid references public.vendors (id) on delete set null,
  qty numeric(10, 2) not null default 1 check (qty >= 0),
  unit_price numeric(10, 2) not null default 0 check (unit_price >= 0),
  unit text not null default 'flat' check (unit in ('flat', 'per_guest', 'per_day', 'per_guest_per_day')),
  paid_by_contributor_id uuid references public.contributors (id) on delete set null,
  is_customary_payment boolean not null default false,
  pay_from text check (char_length(pay_from) <= 120),
  pay_to text check (char_length(pay_to) <= 120)
);

-- ---------- Contributions (cash or goods) ----------
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  event_id uuid not null references public.events (id) on delete cascade,
  contributor_id uuid not null references public.contributors (id) on delete cascade,
  kind text not null check (kind in ('cash', 'goods')),
  amount numeric(10, 2) check (amount >= 0),
  goods_type text check (char_length(goods_type) <= 60),
  goods_qty numeric(10, 2) check (goods_qty >= 0),
  note text check (char_length(note) <= 200),
  status text not null default 'pledged' check (status in ('pledged', 'received')),
  -- How it was paid, and a transaction ID: ready for mobile payments later.
  method text check (method in ('cash', 'check', 'bank', 'mobile')),
  reference text check (char_length(reference) <= 100),
  check ((kind = 'cash' and amount is not null) or kind = 'goods')
);

create index events_user_idx on public.events (user_id, event_date desc);
create index line_items_event_idx on public.line_items (event_id);
create index contributions_event_idx on public.contributions (event_id);
create index contributions_contributor_idx on public.contributions (contributor_id);
create index contributors_user_idx on public.contributors (user_id);

-- ---------- Row level security ----------
alter table public.events enable row level security;
alter table public.groups enable row level security;
alter table public.contributors enable row level security;
alter table public.vendors enable row level security;
alter table public.line_items enable row level security;
alter table public.contributions enable row level security;

create policy "Organizers manage their own events"
  on public.events for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Organizers manage their own groups"
  on public.groups for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Organizers manage their own contributors"
  on public.contributors for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Line items and contributions must also point at one of the organizer's own events.
create policy "Organizers manage line items on their events"
  on public.line_items for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.events e where e.id = event_id and e.user_id = (select auth.uid()))
  );

create policy "Organizers manage contributions on their events"
  on public.contributions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.events e where e.id = event_id and e.user_id = (select auth.uid()))
  );

-- Everyone signed in can read the sample vendors; organizers manage their own.
create policy "Read sample vendors and your own"
  on public.vendors for select to authenticated
  using (user_id is null or (select auth.uid()) = user_id);

create policy "Add your own vendors"
  on public.vendors for insert to authenticated
  with check ((select auth.uid()) = user_id and is_sample = false);

create policy "Edit your own vendors"
  on public.vendors for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and is_sample = false);

create policy "Delete your own vendors"
  on public.vendors for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Newer Supabase projects don't expose new tables to the API automatically.
grant select, insert, update, delete on
  public.events, public.groups, public.contributors,
  public.vendors, public.line_items, public.contributions
to authenticated;

-- ---------- Sample vendor directory (made-up businesses, sample prices) ----------
insert into public.vendors (user_id, name, category, unit_price, unit, contact, is_sample) values
  (null, 'Sample: Island Plate Catering', 'Food', 12.00, 'per_guest_per_day', 'Sample listing – replace with a real caterer', true),
  (null, 'Sample: Reef Side Kitchen', 'Food', 9.50, 'per_guest_per_day', 'Sample listing', true),
  (null, 'Sample: Family Pig Farm', 'Food', 425.00, 'flat', 'Sample listing – price per whole pig', true),
  (null, 'Sample: Ocean Fresh Fish', 'Food', 6.00, 'flat', 'Sample listing – price per lb', true),
  (null, 'Sample: Cold Drinks Supply', 'Drinks', 18.00, 'flat', 'Sample listing – price per case', true),
  (null, 'Sample: Ice House', 'Drinks', 5.00, 'flat', 'Sample listing – price per bag', true),
  (null, 'Sample: Tent and Chair Rentals', 'Rentals', 80.00, 'per_day', 'Sample listing – price per tent', true),
  (null, 'Sample: Party Rentals Co.', 'Rentals', 1.25, 'per_guest_per_day', 'Sample listing – chairs, per guest', true),
  (null, 'Sample: Power and Sound Rental', 'Rentals', 175.00, 'per_day', 'Sample listing – generator + speakers', true),
  (null, 'Sample: Island Rhythm Band', 'Entertainment', 450.00, 'per_day', 'Sample listing', true),
  (null, 'Sample: DJ and MC Services', 'Entertainment', 300.00, 'flat', 'Sample listing', true),
  (null, 'Sample: Event Cleanup Crew', 'Services', 250.00, 'flat', 'Sample listing', true);
