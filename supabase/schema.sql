-- =====================================================================
--  Zuhause – Datenbank für Supabase
--
--  So geht's: Supabase-Dashboard → SQL Editor → "New query" →
--  den gesamten Inhalt dieser Datei einfügen → "Run".
--  Die Datei kann gefahrlos mehrfach ausgeführt werden (z. B. nach Updates).
-- =====================================================================


-- ---------------------------------------------------------------------
--  1. Tabellen
-- ---------------------------------------------------------------------

-- Ein Haushalt = ihr beide. Beitreten geht nur mit dem Einladungscode.
create table if not exists public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Unser Zuhause' check (char_length(name) between 1 and 60),
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  settings    jsonb not null default '{}'::jsonb,   -- z. B. {"weekly_digest": false}
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

-- Einkaufslisten (z. B. "Supermarkt", "Drogerie")
create table if not exists public.shopping_lists (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households(id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 40),
  emoji          text not null default '🛒' check (char_length(emoji) <= 16),
  category_order text[] not null default '{}',   -- Reihenfolge der Abteilungen im Laden
  learn_order    boolean not null default true,  -- Reihenfolge beim Einkaufen automatisch lernen
  shopper_name   text check (char_length(shopper_name) <= 40), -- wer gerade einkauft
  shopping_since timestamptz,
  position       int not null default 0,
  deleted        boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists shopping_lists_household_idx on public.shopping_lists(household_id);

-- Artikel. checked = gekauft (wandert in "Zuletzt gekauft"), deleted = entfernt.
create table if not exists public.shopping_items (
  id           uuid primary key default gen_random_uuid(),   -- wird in der App erzeugt (offline-fähig)
  household_id uuid not null references public.households(id) on delete cascade,
  list_id      uuid not null references public.shopping_lists(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  spec         text not null default '' check (char_length(spec) <= 60),   -- Menge / Notiz
  emoji        text not null default '' check (char_length(emoji) <= 16),
  category     text not null default 'sonstiges' check (char_length(category) <= 40),
  checked      boolean not null default false,
  deleted      boolean not null default false,
  buy_count    int not null default 0 check (buy_count >= 0),   -- wie oft schon gekauft
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  added_by     uuid default auth.uid(),
  updated_by   uuid default auth.uid()
);
create index if not exists shopping_items_household_idx on public.shopping_items(household_id);
create index if not exists shopping_items_list_idx on public.shopping_items(list_id);

-- Eigene Artikel bzw. geänderte Bilder/Abteilungen, die sich die App merkt
create table if not exists public.catalog_overrides (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  key          text not null check (char_length(key) between 1 and 60),
  name         text not null check (char_length(name) between 1 and 60),
  emoji        text not null default '' check (char_length(emoji) <= 16),
  category     text not null check (char_length(category) <= 40),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (household_id, key)
);

-- Reise-Preiswächter
create table if not exists public.travel_watches (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households(id) on delete cascade,
  kind                text not null,   -- flight, hotel, rental, villa, explore (siehe unten)
  title               text not null check (char_length(title) between 1 and 80),
  params              jsonb not null default '{}'::jsonb,
  threshold           numeric(10,2) not null check (threshold > 0),
  currency            text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  check_every_hours   int not null default 24 check (check_every_hours between 3 and 168),
  active              boolean not null default true,
  next_check_at       timestamptz not null default now(),
  last_checked_at     timestamptz,
  last_price          numeric(10,2),
  best_price          numeric(10,2),
  last_notified_price numeric(10,2),
  last_result         jsonb,
  last_error          text,
  created_by          uuid default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists travel_watches_household_idx on public.travel_watches(household_id);
create index if not exists travel_watches_due_idx on public.travel_watches(next_check_at) where active;

-- Preisverlauf (schreibt nur der Preiswächter im Hintergrund)
create table if not exists public.price_points (
  id           bigint generated always as identity primary key,
  watch_id     uuid not null references public.travel_watches(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  price        numeric(10,2),
  checked_at   timestamptz not null default now()
);
create index if not exists price_points_watch_idx on public.price_points(watch_id, checked_at desc);

-- Geräte, die Push-Nachrichten bekommen
create table if not exists public.push_subscriptions (
  endpoint     text primary key check (endpoint like 'https://%'),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh       text not null,
  auth         text not null,
  device       text not null default '' check (char_length(device) <= 40),
  created_at   timestamptz not null default now()
);
create index if not exists push_subscriptions_household_idx on public.push_subscriptions(household_id);

-- Verbrauchte Preis-Suchen pro Monat (für das Gratis-Kontingent von SerpApi)
create table if not exists public.api_usage (
  month    text primary key check (month ~ '^\d{4}-\d{2}$'),
  searches int not null default 0
);

-- Zwischenspeicher des Preiswächters (z. B. Skyscanner-Orts-IDs) – nur für den Hintergrund-Job
create table if not exists public.provider_cache (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Ergänzungen für Datenbanken, die mit einer älteren Version angelegt wurden
-- (bei einer neuen Datenbank passiert hier nichts)
alter table public.households     add column if not exists settings jsonb not null default '{}'::jsonb;
alter table public.shopping_lists add column if not exists learn_order boolean not null default true;
alter table public.shopping_lists add column if not exists shopper_name text check (char_length(shopper_name) <= 40);
alter table public.shopping_lists add column if not exists shopping_since timestamptz;
alter table public.shopping_items add column if not exists buy_count int not null default 0 check (buy_count >= 0);
alter table public.shopping_items add column if not exists added_by uuid default auth.uid();
alter table public.travel_watches drop constraint if exists travel_watches_kind_check;
alter table public.travel_watches add constraint travel_watches_kind_check
  check (kind in ('flight', 'hotel', 'rental', 'villa', 'explore'));


-- ---------------------------------------------------------------------
--  2. Hilfsfunktionen
-- ---------------------------------------------------------------------

create or replace function public.is_member(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.members m
    where m.household_id = h and m.user_id = auth.uid()
  );
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.touch_item()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;

drop trigger if exists shopping_lists_touch on public.shopping_lists;
create trigger shopping_lists_touch before update on public.shopping_lists
  for each row execute function public.touch_updated_at();

drop trigger if exists shopping_items_touch on public.shopping_items;
create trigger shopping_items_touch before update on public.shopping_items
  for each row execute function public.touch_item();

drop trigger if exists catalog_overrides_touch on public.catalog_overrides;
create trigger catalog_overrides_touch before update on public.catalog_overrides
  for each row execute function public.touch_updated_at();

drop trigger if exists travel_watches_touch on public.travel_watches;
create trigger travel_watches_touch before update on public.travel_watches
  for each row execute function public.touch_updated_at();


-- Haushalt anlegen (legt auch gleich eine erste Einkaufsliste an)
create or replace function public.create_household(p_name text, p_display_name text)
returns public.households
language plpgsql security definer set search_path = ''
as $$
declare
  h public.households;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet' using errcode = '42501';
  end if;
  insert into public.households (name)
    values (coalesce(nullif(left(trim(p_name), 60), ''), 'Unser Zuhause'))
    returning * into h;
  insert into public.members (household_id, user_id, display_name)
    values (h.id, auth.uid(), coalesce(left(trim(p_display_name), 40), ''));
  insert into public.shopping_lists (household_id, name, emoji, position)
    values (h.id, 'Einkauf', '🛒', 0);
  return h;
end $$;

-- Mit Einladungscode beitreten
create or replace function public.join_household(p_code text, p_display_name text)
returns public.households
language plpgsql security definer set search_path = ''
as $$
declare
  h public.households;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet' using errcode = '42501';
  end if;
  select * into h from public.households
    where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found then
    raise exception 'Einladungscode nicht gefunden' using errcode = 'P0002';
  end if;
  insert into public.members (household_id, user_id, display_name)
    values (h.id, auth.uid(), coalesce(left(trim(p_display_name), 40), ''))
    on conflict (household_id, user_id) do update set display_name = excluded.display_name;
  return h;
end $$;

-- Neuen Einladungscode erzeugen (der alte wird ungültig)
create or replace function public.new_invite_code(p_household uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  c text;
begin
  if not public.is_member(p_household) then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  update public.households
    set invite_code = upper(substr(md5(gen_random_uuid()::text), 1, 8))
    where id = p_household
    returning invite_code into c;
  return c;
end $$;

-- Zähler für Preis-Suchen (nur der Hintergrund-Job darf das)
-- Stand der Datenbank. Die App vergleicht ihn und bittet um ein Update, wenn er zu alt ist.
create or replace function public.schema_version()
returns int language sql immutable set search_path = ''
as $$ select 25 $$;

create or replace function public.bump_api_usage(p_month text, p_n int default 1)
returns int
language sql security definer set search_path = ''
as $$
  insert into public.api_usage (month, searches) values (p_month, p_n)
  on conflict (month) do update set searches = public.api_usage.searches + excluded.searches
  returning searches;
$$;


-- ---------------------------------------------------------------------
--  3. Zugriffsrechte (Row Level Security)
--     Jede Person sieht nur die Daten ihres eigenen Haushalts.
-- ---------------------------------------------------------------------

alter table public.households         enable row level security;
alter table public.members            enable row level security;
alter table public.shopping_lists     enable row level security;
alter table public.shopping_items     enable row level security;
alter table public.catalog_overrides  enable row level security;
alter table public.travel_watches     enable row level security;
alter table public.price_points       enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.api_usage          enable row level security;
alter table public.provider_cache     enable row level security;  -- ohne Policies: nur service_role

-- Haushalte: lesen und umbenennen nur als Mitglied. Anlegen/Beitreten nur per Funktion.
drop policy if exists households_select on public.households;
create policy households_select on public.households for select to authenticated
  using (public.is_member(id));
drop policy if exists households_update on public.households;
create policy households_update on public.households for update to authenticated
  using (public.is_member(id)) with check (public.is_member(id));

-- Mitglieder: sehen sich gegenseitig, ändern/verlassen nur sich selbst.
drop policy if exists members_select on public.members;
create policy members_select on public.members for select to authenticated
  using (public.is_member(household_id));
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists members_delete_self on public.members;
create policy members_delete_self on public.members for delete to authenticated
  using (user_id = (select auth.uid()));

-- Tabellen, die einfach dem Haushalt gehören
do $$
declare
  t text;
begin
  foreach t in array array['shopping_lists', 'catalog_overrides', 'travel_watches'] loop
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.is_member(household_id)) with check (public.is_member(household_id))',
      t || '_all', t);
  end loop;
end $$;

-- Artikel: zusätzlich muss die Liste zum selben Haushalt gehören
drop policy if exists shopping_items_select on public.shopping_items;
create policy shopping_items_select on public.shopping_items for select to authenticated
  using (public.is_member(household_id));
drop policy if exists shopping_items_insert on public.shopping_items;
create policy shopping_items_insert on public.shopping_items for insert to authenticated
  with check (
    public.is_member(household_id)
    and exists (select 1 from public.shopping_lists l
                where l.id = shopping_items.list_id and l.household_id = shopping_items.household_id)
  );
drop policy if exists shopping_items_update on public.shopping_items;
create policy shopping_items_update on public.shopping_items for update to authenticated
  using (public.is_member(household_id))
  with check (
    public.is_member(household_id)
    and exists (select 1 from public.shopping_lists l
                where l.id = shopping_items.list_id and l.household_id = shopping_items.household_id)
  );
drop policy if exists shopping_items_delete on public.shopping_items;
create policy shopping_items_delete on public.shopping_items for delete to authenticated
  using (public.is_member(household_id));

-- Preisverlauf: nur lesen
drop policy if exists price_points_select on public.price_points;
create policy price_points_select on public.price_points for select to authenticated
  using (public.is_member(household_id));

-- Push-Abos: jede Person verwaltet nur ihre eigenen Geräte
drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_member(household_id));

-- Suchen-Zähler: nur lesen
drop policy if exists api_usage_select on public.api_usage;
create policy api_usage_select on public.api_usage for select to authenticated
  using (true);


-- ---------------------------------------------------------------------
--  4. Rechte für die Rollen von Supabase
-- ---------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on
  public.households, public.members, public.shopping_lists, public.shopping_items,
  public.catalog_overrides, public.travel_watches, public.push_subscriptions
  to authenticated;
grant select on public.price_points, public.api_usage to authenticated;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.create_household(text, text)  from public, anon;
revoke execute on function public.join_household(text, text)    from public, anon;
revoke execute on function public.new_invite_code(uuid)         from public, anon;
revoke execute on function public.is_member(uuid)               from public, anon;
revoke execute on function public.bump_api_usage(text, int)     from public, anon, authenticated;

grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text)   to authenticated;
grant execute on function public.new_invite_code(uuid)        to authenticated;
grant execute on function public.is_member(uuid)              to authenticated, service_role;
grant execute on function public.bump_api_usage(text, int)    to service_role;
grant execute on function public.schema_version()             to authenticated, service_role;


-- ---------------------------------------------------------------------
--  5. Echtzeit-Synchronisierung einschalten
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['households', 'members', 'shopping_lists', 'shopping_items',
                             'catalog_overrides', 'travel_watches'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- Fertig. 🎉


-- ---------------------------------------------------------------------
--  6. Version 1.5: Küche (Rezepte, Wochenplan, Vorrat, Vorlagen),
--     Ernährung (privates Tagebuch, Ziele) und Reiseziel-Guide
--     Alles idempotent: das Skript darf beliebig oft laufen.
-- ---------------------------------------------------------------------

create table if not exists public.recipes (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  image_url    text check (image_url is null or (char_length(image_url) <= 800 and image_url ~ '^https://')),
  source_url   text check (source_url is null or (char_length(source_url) <= 800 and source_url ~ '^https?://')),
  servings     int  not null default 2 check (servings between 1 and 50),
  minutes      int  check (minutes is null or minutes between 0 and 2880),
  ingredients  jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array' and pg_column_size(ingredients) < 60000),
  steps        jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 60000),
  tags         jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array' and pg_column_size(tags) < 4000),
  nutrition    jsonb check (nutrition is null or (jsonb_typeof(nutrition) = 'object' and pg_column_size(nutrition) < 20000)),
  favorite     boolean not null default false,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.meal_plan (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  day          date not null,
  slot         text not null default 'abend' check (slot in ('fruehstueck', 'mittag', 'abend', 'snack')),
  recipe_id    uuid references public.recipes(id) on delete set null,
  title        text not null default '' check (char_length(title) <= 120),
  servings     int  not null default 2 check (servings between 1 and 50),
  note         text not null default '' check (char_length(note) <= 200),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists meal_plan_day on public.meal_plan (household_id, day);

create table if not exists public.pantry_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  emoji        text not null default '' check (char_length(emoji) <= 16),
  category     text not null default 'sonstiges' check (char_length(category) <= 40),
  spec         text not null default '' check (char_length(spec) <= 60),
  best_before  date,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.shopping_templates (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  emoji        text not null default '📝' check (char_length(emoji) <= 16),
  items        jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and pg_column_size(items) < 20000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Ernährungstagebuch: jede Person sieht nur ihre eigenen Einträge
create table if not exists public.food_log (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day          date not null,
  meal         text not null default 'mittag' check (meal in ('fruehstueck', 'mittag', 'abend', 'snack')),
  label        text not null check (char_length(label) between 1 and 120),
  recipe_id    uuid references public.recipes(id) on delete set null,
  food_code    text check (food_code is null or char_length(food_code) <= 40),
  grams        numeric check (grams is null or (grams > 0 and grams <= 5000)),
  servings     numeric check (servings is null or (servings > 0 and servings <= 20)),
  kcal         numeric not null default 0 check (kcal between 0 and 20000),
  protein      numeric not null default 0 check (protein between 0 and 2000),
  carbs        numeric not null default 0 check (carbs between 0 and 2000),
  fat          numeric not null default 0 check (fat between 0 and 2000),
  fiber        numeric not null default 0 check (fiber between 0 and 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists food_log_day on public.food_log (user_id, day);

-- Persönliche Einstellungen (z. B. Ernährungsziele) – nur für einen selbst sichtbar
create table if not exists public.user_settings (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null default auth.uid() unique references auth.users(id) on delete cascade,
  settings     jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 8000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Reiseziel-Guide: gemerkte Orte und Tagesplanung
create table if not exists public.trip_spots (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  place        text not null check (char_length(place) between 1 and 80),
  item_key     text not null check (char_length(item_key) between 1 and 80),
  name         text not null check (char_length(name) between 1 and 120),
  category     text not null default '' check (char_length(category) <= 30),
  lat          double precision check (lat is null or lat between -90 and 90),
  lon          double precision check (lon is null or lon between -180 and 180),
  day          int check (day is null or day between 0 and 30),
  position     int not null default 0 check (position between 0 and 1000),
  note         text not null default '' check (char_length(note) <= 200),
  image_url    text check (image_url is null or (char_length(image_url) <= 800 and image_url ~ '^https://')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

do $$
declare
  t text;
begin
  foreach t in array array['recipes', 'meal_plan', 'pantry_items', 'shopping_templates', 'food_log', 'user_settings', 'trip_spots'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
  -- gehört dem Haushalt
  foreach t in array array['recipes', 'pantry_items', 'shopping_templates', 'trip_spots'] loop
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.is_member(household_id)) with check (public.is_member(household_id))',
      t || '_all', t);
  end loop;
  -- nur die eigene Person
  foreach t in array array['food_log', 'user_settings'] loop
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = auth.uid() and public.is_member(household_id))
         with check (user_id = auth.uid() and public.is_member(household_id))',
      t || '_own', t);
  end loop;
end $$;

-- Wochenplan: ein verknüpftes Rezept muss aus demselben Haushalt stammen
drop policy if exists meal_plan_all on public.meal_plan;
create policy meal_plan_all on public.meal_plan for all to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id) and (recipe_id is null or exists (
    select 1 from public.recipes r where r.id = recipe_id and r.household_id = meal_plan.household_id)));

grant select, insert, update, delete on
  public.recipes, public.meal_plan, public.pantry_items, public.shopping_templates,
  public.food_log, public.user_settings, public.trip_spots
  to authenticated;
grant all on public.recipes, public.meal_plan, public.pantry_items, public.shopping_templates,
  public.food_log, public.user_settings, public.trip_spots to service_role;

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['recipes', 'meal_plan', 'pantry_items', 'shopping_templates', 'food_log', 'user_settings', 'trip_spots'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- =====================================================================
-- 7. „Wir“: gemeinsamer Kalender (inkl. Müllplan), Kostenradar, Date-Ideen (Version 1.7)
-- =====================================================================

-- Termine und Müllabholungen. Serien teilen sich eine series_id (zum gemeinsamen Löschen).
create table if not exists public.calendar_events (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind         text not null default 'termin' check (kind in ('termin', 'muell')),
  waste        text check (waste is null or waste in ('rest', 'bio', 'papier', 'gelb', 'glas', 'gruen', 'sonder')),
  title        text not null default '' check (char_length(title) <= 120),
  day          date not null,
  time         text check (time is null or time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  note         text not null default '' check (char_length(note) <= 300),
  series_id    uuid,
  created_by   uuid default auth.uid() references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists calendar_events_day_idx on public.calendar_events(household_id, day);
create index if not exists calendar_events_series_idx on public.calendar_events(series_id);

-- Wiederkehrende Kosten des gemeinsamen Kontos (ohne Kontodaten)
create table if not exists public.cost_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  emoji        text not null default '' check (char_length(emoji) <= 16),
  amount       numeric(10, 2) not null check (amount > 0 and amount < 1000000),
  every_months int not null default 1 check (every_months in (0, 1, 2, 3, 4, 6, 12, 24)),
  next_due     date not null,
  end_date     date,
  category     text not null default 'sonstiges' check (char_length(category) <= 30),
  note         text not null default '' check (char_length(note) <= 200),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists cost_items_household_idx on public.cost_items(household_id);

-- Date-Ideen: Merken, „nicht unser Ding“, gemacht (mit Sternen und Notiz)
create table if not exists public.date_log (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  idea_key     text not null check (char_length(idea_key) between 1 and 120),
  title        text not null default '' check (char_length(title) <= 160),
  status       text not null check (status in ('like', 'nope', 'done')),
  rating       int check (rating is null or rating between 1 and 5),
  note         text not null default '' check (char_length(note) <= 500),
  done_on      date,
  created_by   uuid default auth.uid() references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists date_log_household_idx on public.date_log(household_id);

-- Veranstaltungen der Woche (schreibt nur der Hintergrund-Job, Mitglieder lesen)
create table if not exists public.date_events (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  week         text not null check (char_length(week) <= 10),
  title        text not null check (char_length(title) <= 200),
  when_text    text not null default '' check (char_length(when_text) <= 120),
  day          date,
  venue        text not null default '' check (char_length(venue) <= 200),
  address      text not null default '' check (char_length(address) <= 300),
  link         text check (link is null or (link like 'https://%' and char_length(link) <= 800)),
  thumbnail    text check (thumbnail is null or (thumbnail like 'https://%' and char_length(thumbnail) <= 800)),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists date_events_household_idx on public.date_events(household_id, week);

do $$
declare
  t text;
begin
  foreach t in array array['calendar_events', 'cost_items', 'date_log', 'date_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
  foreach t in array array['calendar_events', 'cost_items', 'date_log'] loop
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.is_member(household_id)) with check (public.is_member(household_id))',
      t || '_all', t);
  end loop;
end $$;

drop policy if exists date_events_select on public.date_events;
create policy date_events_select on public.date_events for select to authenticated
  using (public.is_member(household_id));

grant select, insert, update, delete on public.calendar_events, public.cost_items, public.date_log to authenticated;
grant select on public.date_events to authenticated;
grant all on public.calendar_events, public.cost_items, public.date_log, public.date_events to service_role;

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['calendar_events', 'cost_items', 'date_log', 'date_events'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- =====================================================================
-- 8. „Geld“: Steuer-Sammler (privat je Person) und Spar-/Depotziele (Version 1.8)
-- =====================================================================

-- Absetzbare Kosten – nur die eigene Person sieht ihre Einträge
create table if not exists public.tax_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  year         int not null check (year between 2015 and 2040),
  category     text not null check (char_length(category) between 1 and 30),
  title        text not null default '' check (char_length(title) <= 120),
  amount       numeric(10, 2) not null default 0 check (amount >= 0 and amount < 1000000),
  meta         jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) < 2000),
  day          date,
  has_receipt  boolean not null default false,
  note         text not null default '' check (char_length(note) <= 300),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists tax_items_user_idx on public.tax_items(user_id, year);

-- Sparziele, Notgroschen, Depots (gemeinsam oder persönlich, für beide sichtbar)
create table if not exists public.savings_goals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id     uuid references auth.users(id) on delete set null,
  kind         text not null default 'ziel' check (kind in ('notgroschen', 'ziel', 'depot', 'av')),
  name         text not null check (char_length(name) between 1 and 80),
  emoji        text not null default '' check (char_length(emoji) <= 16),
  target       numeric(12, 2) check (target is null or (target >= 0 and target < 100000000)),
  target_date  date,
  balance      numeric(12, 2) not null default 0 check (balance > -100000000 and balance < 100000000),
  monthly      numeric(10, 2) not null default 0 check (monthly >= 0 and monthly < 1000000),
  rate         numeric(5, 2) not null default 0 check (rate between -50 and 50),
  history      jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array' and pg_column_size(history) < 8000),
  note         text not null default '' check (char_length(note) <= 300),
  position     int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists savings_goals_household_idx on public.savings_goals(household_id);

do $$
declare
  t text;
begin
  foreach t in array array['tax_items', 'savings_goals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
end $$;

drop policy if exists tax_items_own on public.tax_items;
create policy tax_items_own on public.tax_items for all to authenticated
  using (user_id = auth.uid() and public.is_member(household_id))
  with check (user_id = auth.uid() and public.is_member(household_id));

drop policy if exists savings_goals_all on public.savings_goals;
create policy savings_goals_all on public.savings_goals for all to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id) and (owner_id is null or exists (
    select 1 from public.members m where m.household_id = savings_goals.household_id and m.user_id = savings_goals.owner_id)));

grant select, insert, update, delete on public.tax_items, public.savings_goals to authenticated;
grant all on public.tax_items, public.savings_goals to service_role;

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['tax_items', 'savings_goals'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- =====================================================================
-- 9. „Lernen“: Fortschritt je Person und Lektion (Version 1.9) – nur für sich selbst sichtbar
-- =====================================================================
create table if not exists public.learn_progress (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson       text not null check (char_length(lesson) between 1 and 40),
  status       text not null default 'started' check (status in ('started', 'done')),
  score        int check (score is null or score between 0 and 100),
  answers      jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 6000),
  cards        jsonb not null default '{}'::jsonb check (jsonb_typeof(cards) = 'object' and pg_column_size(cards) < 4000),
  note         text not null default '' check (char_length(note) <= 3000),
  done_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, lesson)
);
create index if not exists learn_progress_user_idx on public.learn_progress(user_id);
alter table public.learn_progress enable row level security;
drop trigger if exists learn_progress_touch on public.learn_progress;
create trigger learn_progress_touch before update on public.learn_progress for each row execute function public.touch_updated_at();
drop policy if exists learn_progress_own on public.learn_progress;
create policy learn_progress_own on public.learn_progress for all to authenticated
  using (user_id = auth.uid() and public.is_member(household_id))
  with check (user_id = auth.uid() and public.is_member(household_id));
grant select, insert, update, delete on public.learn_progress to authenticated;
grant all on public.learn_progress to service_role;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'learn_progress') then
    alter publication supabase_realtime add table public.learn_progress;
  end if;
end $$;

-- =====================================================================
-- 10. Eigene Date-Ideen (Version 1.10) – für beide im Haushalt sichtbar
-- =====================================================================
create table if not exists public.date_ideas (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by   uuid default auth.uid() references auth.users(id) on delete set null,
  title        text not null check (char_length(title) between 1 and 120),
  emoji        text not null default '💡' check (char_length(emoji) <= 16),
  category     text not null default 'genuss' check (category in ('aktiv', 'sport', 'natur', 'kultur', 'genuss', 'wellness', 'abenteuer', 'zuhause')),
  place        text not null default '' check (char_length(place) <= 80),
  description  text not null default '' check (char_length(description) <= 500),
  link         text check (link is null or (char_length(link) <= 500 and link ~ '^https://')),
  budget       int not null default 1 check (budget between 0 and 3),
  hours        numeric(4, 1) check (hours is null or (hours > 0 and hours <= 72)),
  indoor       boolean not null default false,
  season       text not null default 'all' check (season in ('all', 'warm', 'summer', 'winter', 'advent')),
  in_rotation  boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists date_ideas_household_idx on public.date_ideas(household_id);
alter table public.date_ideas enable row level security;
drop trigger if exists date_ideas_touch on public.date_ideas;
create trigger date_ideas_touch before update on public.date_ideas for each row execute function public.touch_updated_at();
drop policy if exists date_ideas_all on public.date_ideas;
create policy date_ideas_all on public.date_ideas for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.date_ideas to authenticated;
grant all on public.date_ideas to service_role;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'date_ideas') then
    alter publication supabase_realtime add table public.date_ideas;
  end if;
end $$;

-- =====================================================================
-- 11. Anschaffungen, Bucket List, Sport (Version 1.11) – für beide im Haushalt
-- =====================================================================
create table if not exists public.wishlist_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  wanted_by     uuid references auth.users(id) on delete set null,
  title         text not null check (char_length(title) between 1 and 120),
  kind          text not null default 'must' check (kind in ('must', 'wish')),
  room          text not null default 'sonstiges' check (char_length(room) between 1 and 30),
  price         numeric(10, 2) check (price is null or (price >= 0 and price < 1000000)),
  link          text check (link is null or (char_length(link) <= 500 and link ~ '^https://')),
  note          text not null default '' check (char_length(note) <= 500),
  status        text not null default 'open' check (status in ('open', 'bought')),
  bought_at     date,
  bought_price  numeric(10, 2) check (bought_price is null or (bought_price >= 0 and bought_price < 1000000)),
  position      int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists wishlist_items_household_idx on public.wishlist_items(household_id);

create table if not exists public.bucket_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  title         text not null check (char_length(title) between 1 and 120),
  emoji         text not null default '🌟' check (char_length(emoji) <= 16),
  category      text not null default 'erleben' check (category in ('reisen', 'erleben', 'abenteuer', 'lernen', 'zuhause', 'sonstiges')),
  description   text not null default '' check (char_length(description) <= 800),
  target_year   int check (target_year is null or target_year between 2000 and 2100),
  steps         jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 4000),
  status        text not null default 'open' check (status in ('open', 'done')),
  done_on       date,
  done_note     text not null default '' check (char_length(done_note) <= 800),
  rating        int check (rating is null or rating between 1 and 5),
  position      int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists bucket_items_household_idx on public.bucket_items(household_id);

create table if not exists public.sport_sessions (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day           date not null,
  type          text not null check (char_length(type) between 1 and 20),
  minutes       int check (minutes is null or minutes between 1 and 1440),
  distance_km   numeric(6, 2) check (distance_km is null or (distance_km >= 0 and distance_km < 10000)),
  together      boolean not null default false,
  note          text not null default '' check (char_length(note) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists sport_sessions_household_idx on public.sport_sessions(household_id, day);

do $$
declare
  t text;
begin
  foreach t in array array['wishlist_items', 'bucket_items', 'sport_sessions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

drop policy if exists wishlist_items_all on public.wishlist_items;
create policy wishlist_items_all on public.wishlist_items for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
drop policy if exists bucket_items_all on public.bucket_items;
create policy bucket_items_all on public.bucket_items for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
-- Sport: beide sehen alles (gemeinsame Ziele), eintragen/ändern nur die eigenen Einheiten
drop policy if exists sport_sessions_select on public.sport_sessions;
create policy sport_sessions_select on public.sport_sessions for select to authenticated using (public.is_member(household_id));
drop policy if exists sport_sessions_write on public.sport_sessions;
create policy sport_sessions_write on public.sport_sessions for insert to authenticated with check (public.is_member(household_id) and user_id = auth.uid());
drop policy if exists sport_sessions_update on public.sport_sessions;
create policy sport_sessions_update on public.sport_sessions for update to authenticated using (public.is_member(household_id) and user_id = auth.uid()) with check (public.is_member(household_id) and user_id = auth.uid());
drop policy if exists sport_sessions_delete on public.sport_sessions;
create policy sport_sessions_delete on public.sport_sessions for delete to authenticated using (public.is_member(household_id) and user_id = auth.uid());

-- =====================================================================
-- 12. Schritte je Tag (Version 1.12) – nur für die eigene Person sichtbar
--     Die Begleit-App „Zuhause Sync“ schreibt steps, die Web-App nur steps_manual.
-- =====================================================================
create table if not exists public.activity_days (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day           date not null,
  steps         int not null default 0 check (steps between 0 and 200000),
  steps_phone   int check (steps_phone is null or steps_phone between 0 and 200000),
  steps_health  int check (steps_health is null or steps_health between 0 and 200000),
  steps_manual  int check (steps_manual is null or steps_manual between 0 and 200000),
  synced_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, day)
);
alter table public.activity_days enable row level security;
drop trigger if exists activity_days_touch on public.activity_days;
create trigger activity_days_touch before update on public.activity_days for each row execute function public.touch_updated_at();

-- Ein späterer Abgleich mit weniger Daten (z. B. App neu installiert) darf den Tag nicht verkleinern
create or replace function public.activity_days_keep_max() returns trigger language plpgsql set search_path = '' as $$
begin
  new.steps := greatest(new.steps, old.steps);
  return new;
end $$;
drop trigger if exists activity_days_max on public.activity_days;
create trigger activity_days_max before update on public.activity_days for each row execute function public.activity_days_keep_max();

drop policy if exists activity_days_own on public.activity_days;
create policy activity_days_own on public.activity_days for all to authenticated
  using (user_id = auth.uid() and public.is_member(household_id))
  with check (user_id = auth.uid() and public.is_member(household_id));
grant select, insert, update, delete on public.activity_days to authenticated;
grant all on public.activity_days to service_role;

-- Trainings von der Uhr: external_id verhindert Doppel-Import, steps = Schritte während der Einheit
alter table public.sport_sessions add column if not exists external_id text check (external_id is null or char_length(external_id) between 1 and 80);
alter table public.sport_sessions add column if not exists steps int check (steps is null or steps between 0 and 200000);
create unique index if not exists sport_sessions_external_idx on public.sport_sessions(user_id, external_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activity_days') then
    alter publication supabase_realtime add table public.activity_days;
  end if;
end $$;

-- =====================================================================
-- 13. Eigene Produkte mit Nährwerten je 100 g/ml (Version 1.13) – für den ganzen Haushalt
--     aliases: Zutaten in Rezepten, für die diese Werte statt des Durchschnitts gelten
-- =====================================================================
create table if not exists public.food_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 120),
  brand         text not null default '' check (char_length(brand) <= 60),
  barcode       text check (barcode is null or barcode ~ '^[0-9]{8,14}$'),
  aliases       text[] not null default '{}' check (cardinality(aliases) <= 20),
  kcal          numeric not null check (kcal between 0 and 950),
  protein       numeric not null default 0 check (protein between 0 and 100),
  carbs         numeric not null default 0 check (carbs between 0 and 100),
  fat           numeric not null default 0 check (fat between 0 and 100),
  fiber         numeric not null default 0 check (fiber between 0 and 100),
  sugar         numeric check (sugar is null or sugar between 0 and 100),
  salt          numeric check (salt is null or salt between 0 and 100),
  piece_g       numeric check (piece_g is null or (piece_g > 0 and piece_g <= 5000)),
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists food_items_household_idx on public.food_items(household_id);
alter table public.food_items enable row level security;
drop trigger if exists food_items_touch on public.food_items;
create trigger food_items_touch before update on public.food_items for each row execute function public.touch_updated_at();
drop policy if exists food_items_all on public.food_items;
create policy food_items_all on public.food_items for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.food_items to authenticated;
grant all on public.food_items to service_role;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'food_items') then
    alter publication supabase_realtime add table public.food_items;
  end if;
end $$;

-- =====================================================================
-- 14. „Heute“ (Version 2.0): Müll abhaken, gemeinsam zusagen
-- =====================================================================
alter table public.calendar_events add column if not exists done boolean not null default false;

-- Vorschläge („Eislaufen am Samstag?“). votes = { "<user_id>": "yes" | "no" }
create table if not exists public.proposals (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  day           date not null,
  time          text check (time is null or time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  votes         jsonb not null default '{}' check (jsonb_typeof(votes) = 'object' and pg_column_size(votes) < 4000),
  status        text not null default 'open' check (status in ('open', 'yes', 'no')),
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists proposals_household_idx on public.proposals(household_id, day);
alter table public.proposals enable row level security;
drop trigger if exists proposals_touch on public.proposals;
create trigger proposals_touch before update on public.proposals for each row execute function public.touch_updated_at();
drop policy if exists proposals_all on public.proposals;
create policy proposals_all on public.proposals for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.proposals to authenticated;
grant all on public.proposals to service_role;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'proposals') then
    alter publication supabase_realtime add table public.proposals;
  end if;
end $$;

-- =====================================================================
-- 15. Blind Date (Version 2.1)
--     blind_dates   = was beide sehen (Tag, Uhrzeit, Tipp). Ändern darf nur, wer es geplant hat.
--     blind_secrets = der Plan. Für andere erst lesbar, wenn aufgelöst wurde.
--     blind_notes   = private Notizen, nie für andere lesbar.
--     blind_hints   = Hinweise. Für andere erst ab ihrem Tag lesbar.
--     Die beiden geheimen Tabellen sind absichtlich NICHT in supabase_realtime.
-- =====================================================================
create table if not exists public.blind_dates (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  created_by    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day           date not null,
  time          text check (time is null or time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  tip           text not null default '' check (char_length(tip) <= 120),
  reveal_at     timestamptz,
  revealed      boolean not null default false,
  hints_total   int not null default 0 check (hints_total between 0 and 5),
  event_id      uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table if not exists public.blind_secrets (
  id            uuid primary key, -- dieselbe id wie in blind_dates
  household_id  uuid not null references public.households(id) on delete cascade,
  created_by    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  place         text not null default '' check (char_length(place) <= 160),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table if not exists public.blind_hints (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  blind_id      uuid not null,
  created_by    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text          text not null check (char_length(text) between 1 and 160),
  show_on       date not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists blind_dates_household_idx on public.blind_dates(household_id, day);
create index if not exists blind_hints_blind_idx on public.blind_hints(blind_id);

create or replace function public.blind_is_open(p_id uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blind_dates b where b.id = p_id and b.created_by = p_owner
                 and public.is_member(b.household_id) and (b.revealed or b.reveal_at <= now()));
$$;
revoke all on function public.blind_is_open(uuid, uuid) from public, anon;
grant execute on function public.blind_is_open(uuid, uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['blind_dates', 'blind_secrets', 'blind_hints'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (created_by = auth.uid() and public.is_member(household_id))', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid() and public.is_member(household_id))', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using (created_by = auth.uid())', t || '_delete', t);
  end loop;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'blind_dates') then
    alter publication supabase_realtime add table public.blind_dates;
  end if;
end $$;
drop policy if exists blind_dates_select on public.blind_dates;
create policy blind_dates_select on public.blind_dates for select to authenticated using (public.is_member(household_id));
drop policy if exists blind_secrets_select on public.blind_secrets;
create policy blind_secrets_select on public.blind_secrets for select to authenticated
  using (created_by = auth.uid() or (public.is_member(household_id) and public.blind_is_open(id, created_by)));
drop policy if exists blind_hints_select on public.blind_hints;
create policy blind_hints_select on public.blind_hints for select to authenticated
  using (created_by = auth.uid() or (public.is_member(household_id) and (show_on <= (now() at time zone 'Europe/Berlin')::date or public.blind_is_open(blind_id, created_by))));

-- Notizen der planenden Person: immer nur für sie
create table if not exists public.blind_notes (
  id            uuid primary key,
  household_id  uuid not null references public.households(id) on delete cascade,
  created_by    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notes         text not null default '' check (char_length(notes) <= 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.blind_notes enable row level security;
drop trigger if exists blind_notes_touch on public.blind_notes;
create trigger blind_notes_touch before update on public.blind_notes for each row execute function public.touch_updated_at();
drop policy if exists blind_notes_own on public.blind_notes;
create policy blind_notes_own on public.blind_notes for all to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid() and public.is_member(household_id));
grant select, insert, update, delete on public.blind_notes to authenticated;
grant all on public.blind_notes to service_role;


-- =====================================================================
-- 16. Version 3.0: Nachrichten zur Einkaufsliste, Prospekt mit Angeboten
-- =====================================================================

-- Zwei Erweiterungen, die Supabase kostenlos mitbringt: pg_net verschickt Nachrichten, pg_cron kennt die Uhrzeit.
-- Lässt sich eine nicht einschalten, läuft alles andere weiter. Die App zeigt es unter „Mehr“ an.
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net: %', sqlerrm; end $$;
do $$ begin create extension if not exists pg_cron; exception when others then raise notice 'pg_cron: %', sqlerrm; end $$;

-- Kurzzeit-Ausweise für die Push-Dienste (Google, Apple …). Der Preiswächter stellt sie alle 3 Stunden neu aus,
-- sie gelten 20 Stunden. So bleibt der private Schlüssel nur in GitHub.
create table if not exists public.push_passes (
  origin     text primary key check (origin ~ '^https://[a-z0-9.-]+$'),
  header     text not null,
  expires_at timestamptz not null
);

-- Wer ändert gerade die Einkaufsliste? Nur der erste Artikel einer Runde meldet sich.
create table if not exists public.push_rounds (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  list_id      uuid,
  first_name   text not null default '',
  first_kind   text not null default 'add' check (first_kind in ('add', 'remove', 'tick')),
  others       int not null default 0,   -- weitere Artikel derselben Art in dieser Runde
  changes      int not null default 1,
  started_at   timestamptz not null default now(),
  last_at      timestamptz not null default now()
);

-- Was dem Handy beim Wecken erzählt wird (die Push-Nachricht selbst ist leer)
create table if not exists public.push_inbox (
  user_id      uuid not null references auth.users(id) on delete cascade,
  topic        text not null check (topic in ('einkauf', 'prospekt', 'test')),
  household_id uuid not null references public.households(id) on delete cascade,
  actor        uuid,
  message      jsonb,
  requests     bigint[] not null default '{}',
  at           timestamptz not null default now(),
  primary key (user_id, topic)
);
alter table public.push_subscriptions add column if not exists fetched_at timestamptz;

-- Der Wochenprospekt eures Marktes. Schreibt nur der Hintergrund-Job, lesen dürfen beide.
create table if not exists public.leaflets (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  market       text not null check (market ~ '^[0-9]{3,9}$'),
  week         text not null check (week ~ '^[0-9]{4}-[0-9]{2}$'),   -- Kalenderwoche, z. B. 2027-01
  valid_from   date not null,
  valid_to     date not null,
  version      int not null default 1,
  pages        int not null default 0,
  source_url   text check (source_url is null or (char_length(source_url) <= 300 and source_url ~ '^https://')),
  offers       jsonb not null default '[]'::jsonb check (jsonb_typeof(offers) = 'array' and pg_column_size(offers) < 400000),
  notice       jsonb,
  announced_at timestamptz,
  checked_at   timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (household_id, market, week)
);

-- Wann wurde zuletzt nach dem Prospekt gesehen und was kam heraus? (für die Anzeige in der App)
create table if not exists public.leaflet_status (
  id           uuid not null default gen_random_uuid(),
  household_id uuid primary key references public.households(id) on delete cascade,
  market       text not null default '',
  state        text not null default 'ok' check (state in ('ok', 'wait', 'missing', 'error')),
  message      text not null default '' check (char_length(message) <= 300),
  checked_at   timestamptz not null default now()
);

alter table public.push_passes enable row level security;   -- ohne Policies: nur für den Hintergrund
alter table public.push_rounds enable row level security;
alter table public.push_inbox  enable row level security;
alter table public.leaflets    enable row level security;
alter table public.leaflet_status enable row level security;
revoke all on public.push_passes, public.push_rounds, public.push_inbox, public.leaflets, public.leaflet_status from anon, authenticated;
grant select on public.leaflets, public.leaflet_status to authenticated;
grant all on public.push_passes, public.push_rounds, public.push_inbox, public.leaflets, public.leaflet_status to service_role;
drop policy if exists leaflets_select on public.leaflets;
create policy leaflets_select on public.leaflets for select to authenticated using (public.is_member(household_id));
drop policy if exists leaflet_status_select on public.leaflet_status;
create policy leaflet_status_select on public.leaflet_status for select to authenticated using (public.is_member(household_id));
drop trigger if exists leaflets_touch on public.leaflets;
create trigger leaflets_touch before update on public.leaflets for each row execute function public.touch_updated_at();

-- Weckt die Geräte des Haushalts. Rückgabe: Nummern der Anfragen (leer = niemand erreichbar)
create or replace function public.push_send(p_household uuid, p_topic text, p_message jsonb, p_except uuid default null, p_only uuid default null)
returns bigint[]
language plpgsql security definer set search_path = ''
as $$
declare
  dev record;
  ids bigint[] := '{}';
  mine bigint[];
  person uuid;
begin
  for person in
    select distinct s.user_id
      from public.push_subscriptions s
      join public.members m on m.household_id = s.household_id and m.user_id = s.user_id
      left join public.user_settings u on u.user_id = s.user_id
     where s.household_id = p_household
       and (p_except is null or s.user_id <> p_except)
       and (p_only is null or s.user_id = p_only)
       and (p_topic = 'test' or coalesce(u.settings #>> array['push', p_topic], 'true') <> 'false')
  loop
    mine := '{}';
    for dev in
      select s.endpoint, p.header
        from public.push_subscriptions s
        join public.push_passes p on p.origin = substring(s.endpoint from '^https://[^/]+') and p.expires_at > now() + interval '1 minute'
       where s.household_id = p_household and s.user_id = person
    loop
      mine := mine || net.http_post(
        url := dev.endpoint,
        body := null::jsonb,
        headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', dev.header, 'TTL', '7200', 'Urgency', 'high'),
        timeout_milliseconds := 5000);
    end loop;
    if cardinality(mine) > 0 then
      insert into public.push_inbox (user_id, topic, household_id, actor, message, requests, at)
        values (person, p_topic, p_household, p_except, p_message, mine, clock_timestamp())
        on conflict (user_id, topic) do update set household_id = excluded.household_id, actor = excluded.actor,
          message = excluded.message, requests = excluded.requests, at = excluded.at;
      ids := ids || mine;
    end if;
  end loop;
  return ids;
end $$;

-- Einkaufsliste geändert: Beim ersten Artikel bekommt die andere Person eine Nachricht,
-- danach ist Ruhe, bis eine Stunde lang nichts mehr geändert wurde.
create or replace function public.shopping_items_push()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  who  uuid := auth.uid();
  kind text;
  r    public.push_rounds;
begin
  if who is null then return null; end if;
  if tg_op = 'INSERT' then
    if not new.checked and not new.deleted then kind := 'add'; end if;
  elsif new.deleted and not old.deleted and not old.checked then kind := 'remove';
  elsif new.checked and not old.checked and not new.deleted then kind := 'tick';
  elsif not new.checked and not new.deleted and (old.checked or old.deleted) then kind := 'add';
  end if;
  if kind is null then return null; end if;

  insert into public.push_rounds as p (user_id, household_id, list_id, first_name, first_kind)
    values (who, new.household_id, new.list_id, new.name, kind)
    on conflict (user_id) do update set
      others       = case when p.last_at < now() - interval '1 hour' then 0 when p.first_kind = excluded.first_kind then p.others + 1 else p.others end,
      changes      = case when p.last_at < now() - interval '1 hour' then 1 else p.changes + 1 end,
      household_id = excluded.household_id,
      list_id      = case when p.last_at < now() - interval '1 hour' then excluded.list_id else p.list_id end,
      first_name   = case when p.last_at < now() - interval '1 hour' then excluded.first_name else p.first_name end,
      first_kind   = case when p.last_at < now() - interval '1 hour' then excluded.first_kind else p.first_kind end,
      started_at   = case when p.last_at < now() - interval '1 hour' then now() else p.started_at end,
      last_at      = now()
    returning * into r;
  if r.changes = 1 then perform public.push_send(new.household_id, 'einkauf', null, who); end if;
  return null;
exception when others then
  return null;   -- Eine Nachricht darf nie verhindern, dass ein Artikel gespeichert wird
end $$;

drop trigger if exists shopping_items_push_new on public.shopping_items;
create trigger shopping_items_push_new after insert on public.shopping_items
  for each row execute function public.shopping_items_push();
drop trigger if exists shopping_items_push_change on public.shopping_items;
create trigger shopping_items_push_change after update on public.shopping_items
  for each row when (old.checked is distinct from new.checked or old.deleted is distinct from new.deleted)
  execute function public.shopping_items_push();

create or replace function public.push_shopping_text(p_actor uuid, p_household uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  r     public.push_rounds;
  who   text;
  what  text;
  list  text;
begin
  select * into r from public.push_rounds where user_id = p_actor and household_id = p_household;
  if not found then return null; end if;
  select nullif(trim(display_name), '') into who from public.members where household_id = p_household and user_id = p_actor;
  who := coalesce(who, 'Jemand');
  what := r.first_name || case when r.others > 0 then ' und ' || r.others || ' weitere' else '' end;
  if (select count(*) from public.shopping_lists where household_id = p_household and not deleted) > 1 then
    select ' (' || name || ')' into list from public.shopping_lists where id = r.list_id;
  end if;
  return jsonb_build_object('tag', 'einkauf', 'url', './#/einkauf' || coalesce('?liste=' || r.list_id, '')) || case r.first_kind
    when 'tick' then jsonb_build_object('title', '🛒 ' || who || ' ist einkaufen', 'body',
      what || case when r.others > 0 then ' sind' else ' ist' end || ' schon abgehakt. Fehlt noch etwas?')
    when 'remove' then jsonb_build_object('title', '🛒 Nicht mehr auf der Liste: ' || what, 'body', who || ' hat aufgeräumt' || coalesce(list, '') || '.')
    else jsonb_build_object('title', '🛒 Neu auf der Liste: ' || what, 'body', 'Eingetragen von ' || who || coalesce(list, '') || '.')
  end;
end $$;

-- Das geweckte Handy fragt, was es anzeigen soll. Die Geräte-Adresse ist lang, zufällig und nur dem Gerät bekannt.
create or replace function public.push_fetch(p_endpoint text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  dev public.push_subscriptions;
  m   public.push_inbox;
  txt jsonb;
  res jsonb := '[]'::jsonb;
begin
  if p_endpoint is null or char_length(p_endpoint) not between 40 and 2000 then return null; end if;
  select * into dev from public.push_subscriptions where endpoint = p_endpoint for update;
  if not found then return null; end if;
  for m in select * from public.push_inbox i where i.user_id = dev.user_id and i.at > now() - interval '1 day' order by i.at desc loop
    txt := case when m.topic = 'einkauf' then public.push_shopping_text(m.actor, m.household_id) else m.message end;
    if txt is not null then
      res := res || jsonb_build_array(txt || jsonb_build_object('topic', m.topic, 'fresh', dev.fetched_at is null or m.at > dev.fetched_at));
    end if;
  end loop;
  update public.push_subscriptions set fetched_at = clock_timestamp() where endpoint = p_endpoint;
  return res;
end $$;

-- Samstags um 8 Uhr: neuer Prospekt. Wird von pg_cron gerufen (zweimal, wegen Sommer- und Winterzeit).
-- Ohne pg_cron schickt der Preiswächter die Nachricht bei seinem nächsten Lauf nach 8 Uhr.
create or replace function public.push_leaflets()
returns int language plpgsql security definer set search_path = ''
as $$
declare
  l public.leaflets;
  n int := 0;
begin
  if extract(hour from now() at time zone 'Europe/Berlin') <> 8 then return 0; end if;
  for l in select * from public.leaflets where announced_at is null and notice is not null
                and valid_from > (now() at time zone 'Europe/Berlin')::date for update skip locked loop
    if cardinality(public.push_send(l.household_id, 'prospekt', l.notice)) > 0 then
      update public.leaflets set announced_at = now() where id = l.id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
do $$ begin
  perform cron.schedule('zuhause-prospekt', '0 6,7 * * 6', 'select public.push_leaflets()');
exception when others then raise notice 'Zeitplan: %', sqlerrm; end $$;

-- Für „Mehr“: Ist alles bereit? Und eine echte Test-Nachricht an die eigenen Geräte.
create or replace function public.push_status()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  hh uuid;
begin
  if auth.uid() is null then return null; end if;
  select household_id into hh from public.members where user_id = auth.uid() order by joined_at desc limit 1;
  return jsonb_build_object(
    'net', exists (select 1 from pg_catalog.pg_extension where extname = 'pg_net'),
    'cron', exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron'),
    'mine', (select count(*) from public.push_subscriptions s where s.user_id = auth.uid()),
    'ready', (select count(*) from public.push_subscriptions s join public.push_passes p
                on p.origin = substring(s.endpoint from '^https://[^/]+') and p.expires_at > now() where s.user_id = auth.uid()),
    'partner', (select count(*) from public.push_subscriptions s where s.household_id = hh and s.user_id <> auth.uid()));
end $$;

create or replace function public.push_test()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  hh  uuid;
  ids bigint[];
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  select household_id into hh from public.members where user_id = auth.uid() order by joined_at desc limit 1;
  if hh is null then return jsonb_build_object('sent', 0); end if;
  if exists (select 1 from public.push_inbox where user_id = auth.uid() and topic = 'test' and at > now() - interval '10 seconds') then
    return jsonb_build_object('sent', 0, 'wait', true);
  end if;
  ids := public.push_send(hh, 'test', jsonb_build_object('title', '🔔 Klappt!', 'tag', 'test', 'url', './#/mehr',
    'body', 'So meldet sich die Einkaufsliste, wenn die andere Person etwas ändert.'), null, auth.uid());
  return jsonb_build_object('sent', cardinality(ids));
exception when undefined_function or invalid_schema_name then
  return jsonb_build_object('sent', 0, 'error', 'pg_net');
end $$;

-- Was hat der Push-Dienst zum letzten Test gesagt? 201 = angenommen
create or replace function public.push_test_result()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  ids bigint[];
  res jsonb;
begin
  select requests into ids from public.push_inbox where user_id = auth.uid() and topic = 'test';
  if ids is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('status', r.status_code, 'error', left(coalesce(r.error_msg, r.content, ''), 200))), '[]'::jsonb)
    into res from net._http_response r where r.id = any(ids);
  return res;
exception when others then
  return '[]'::jsonb;
end $$;

revoke execute on function public.push_send(uuid, text, jsonb, uuid, uuid)  from public, anon, authenticated;
revoke execute on function public.shopping_items_push()                    from public, anon, authenticated;
revoke execute on function public.push_shopping_text(uuid, uuid)           from public, anon, authenticated;
revoke execute on function public.push_leaflets()                          from public, anon, authenticated;
revoke execute on function public.push_status()                            from public, anon;
revoke execute on function public.push_test()                              from public, anon;
revoke execute on function public.push_test_result()                       from public, anon;
revoke execute on function public.push_fetch(text)                         from public;
grant execute on function public.push_status(), public.push_test(), public.push_test_result() to authenticated;
grant execute on function public.push_fetch(text) to anon, authenticated;
grant execute on function public.push_leaflets() to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'leaflets') then
    alter publication supabase_realtime add table public.leaflets;
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'leaflet_status') then
    alter publication supabase_realtime add table public.leaflet_status;
  end if;
end $$;
