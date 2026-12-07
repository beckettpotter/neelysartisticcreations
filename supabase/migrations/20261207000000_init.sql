-- Neely's Artistic Creations: initial schema.
-- Adapted from docs/handoff/db/schema.sql.
--
-- Security model
--   * Public visitors never write to tables directly. Public forms and checkout go through
--     Next.js route handlers that validate input, check a honeypot and a rate limit, then call
--     the functions below with the service role.
--   * The studio (member zone) uses the signed-in user's session, so row-level security applies.
--     Admin rights come from the admins table, checked by is_admin().

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pieces (watercolors and cards)
-- ---------------------------------------------------------------------------
create table public.pieces (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null check (kind in ('watercolor', 'card')),
  title text not null check (length(title) between 1 and 200),
  description text not null default '',
  subject text not null default '',
  size text not null default '',
  year text not null default '',
  price_cents integer check (price_cents is null or price_cents >= 0),
  status text not null default 'available'
    check (status in ('available', 'reserved', 'sold', 'not_for_sale')),
  alt_text text not null default '',
  image_path text not null,          -- folder in public-images holding the sized WebP/JPEG files
  image_width integer not null default 0,
  image_height integer not null default 0,
  original_path text,                -- private original upload in the originals bucket
  featured boolean not null default false,
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Alt text is required to publish.
  constraint pieces_alt_required check (not published or length(btrim(alt_text)) > 0)
);
create index pieces_listing_idx on public.pieces (kind, published, sort_order);
create trigger pieces_updated_at before update on public.pieces
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Orders (Zelle, confirmed manually)
-- ---------------------------------------------------------------------------
-- Codes are reserved when the checkout dialog opens, so the memo the buyer pastes is unique
-- before any order exists.
create table public.order_codes (
  code text primary key check (code ~ '^N-[0-9A-Z]{4}$'),
  piece_id uuid references public.pieces (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null references public.order_codes (code),
  piece_id uuid references public.pieces (id) on delete set null,
  piece_title text not null,         -- snapshot at order time
  amount_cents integer not null check (amount_cents >= 0),
  buyer_name text not null,
  buyer_email text not null,
  note text not null default '',
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'paid', 'shipped', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_created_idx on public.orders (created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Inquiries (messages and commission requests)
-- ---------------------------------------------------------------------------
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('message', 'commission')),
  name text not null,
  email text not null,
  phone text not null default '',
  topic text not null default '',          -- messages
  project_type text not null default '',   -- commissions
  size text not null default '',
  budget text not null default '',
  needed_by date,
  message text not null,
  reference_image_path text,               -- private references bucket
  status text not null default 'New',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inquiries_status_check check (
    (type = 'message' and status in ('New', 'Replied', 'Archived'))
    or (type = 'commission' and status in
      ('New', 'In discussion', 'Quoted', 'Deposit received', 'In progress', 'Completed', 'Declined'))
  )
);
create index inquiries_created_idx on public.inquiries (created_at desc);
create trigger inquiries_updated_at before update on public.inquiries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
-- Public content, theme, page visibility and commission settings. Defaults live in
-- content/site-defaults.json and are merged in by the app, so this row only stores changes.
create table public.site_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
-- Settings that never appear in page source: the Zelle contact is only sent by the checkout API.
create table public.private_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();
create trigger private_settings_updated_at before update on public.private_settings
  for each row execute function public.set_updated_at();
insert into public.site_settings (id, data) values (1, '{}'::jsonb) on conflict do nothing;
insert into public.private_settings (id, data) values (1, '{}'::jsonb) on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Rate limits and email delivery log
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null,                 -- order-buyer, order-owner, message, commission, test
  to_address text not null,
  subject text not null,
  status text not null check (status in ('sent', 'logged', 'failed')),
  provider_id text,
  error text
);
create index email_log_created_idx on public.email_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.pieces enable row level security;
alter table public.order_codes enable row level security;
alter table public.orders enable row level security;
alter table public.inquiries enable row level security;
alter table public.site_settings enable row level security;
alter table public.private_settings enable row level security;
alter table public.rate_limits enable row level security;
alter table public.email_log enable row level security;

create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

create policy "public reads published pieces" on public.pieces
  for select to anon, authenticated using (published = true);
create policy "admin all pieces" on public.pieces
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin all order codes" on public.order_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all orders" on public.orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all inquiries" on public.inquiries
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads site settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "admin writes site settings" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin all private settings" on public.private_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin reads email log" on public.email_log
  for select to authenticated using (public.is_admin());
-- rate_limits: no policies; only the service role touches it.

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Reserve a unique order code like N-4F2A. Service role only.
create or replace function public.reserve_order_code(p_piece_id uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_alphabet constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_code text;
  i integer;
begin
  for attempt in 1..20 loop
    v_code := 'N-';
    for i in 1..4 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * 36)::int, 1);
    end loop;
    begin
      insert into public.order_codes (code, piece_id) values (v_code, p_piece_id);
      return v_code;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
  raise exception 'could_not_reserve_code';
end;
$$;

-- Create an order and reserve the piece in one transaction. Service role only.
create or replace function public.create_order(
  p_code text,
  p_piece_id uuid,
  p_buyer_name text,
  p_buyer_email text,
  p_note text,
  p_allow_cards boolean
) returns public.orders
language plpgsql set search_path = '' as $$
declare
  v_piece public.pieces;
  v_order public.orders;
begin
  select * into v_piece from public.pieces where id = p_piece_id for update;
  if not found or not v_piece.published then
    raise exception 'piece_unavailable';
  end if;
  if v_piece.kind = 'card' and not p_allow_cards then
    raise exception 'piece_unavailable';
  end if;
  if v_piece.status <> 'available' or coalesce(v_piece.price_cents, 0) <= 0 then
    raise exception 'piece_unavailable';
  end if;
  if not exists (
    select 1 from public.order_codes c where c.code = p_code and c.piece_id = p_piece_id
  ) or exists (select 1 from public.orders o where o.code = p_code) then
    raise exception 'invalid_code';
  end if;

  insert into public.orders (code, piece_id, piece_title, amount_cents, buyer_name, buyer_email, note)
  values (p_code, v_piece.id, v_piece.title, v_piece.price_cents, p_buyer_name, p_buyer_email, coalesce(p_note, ''))
  returning * into v_order;

  update public.pieces set status = 'reserved' where id = v_piece.id;
  return v_order;
end;
$$;

-- Change an order's status with the piece-status side effects from the spec.
-- Runs as the caller, so row-level security limits it to admins.
create or replace function public.set_order_status(p_order_id uuid, p_status text) returns public.orders
language plpgsql set search_path = '' as $$
declare
  v_order public.orders;
begin
  update public.orders set status = p_status where id = p_order_id returning * into v_order;
  if not found then
    raise exception 'order_not_found';
  end if;
  if v_order.piece_id is not null then
    if p_status in ('paid', 'shipped') then
      update public.pieces set status = 'sold' where id = v_order.piece_id;
    elsif p_status = 'awaiting_payment' then
      update public.pieces set status = 'reserved' where id = v_order.piece_id;
    elsif p_status = 'cancelled' then
      update public.pieces set status = 'available' where id = v_order.piece_id and status = 'reserved';
    end if;
  end if;
  return v_order;
end;
$$;

-- Set display order from a list of ids. Runs as the caller (admins only through RLS).
create or replace function public.reorder_pieces(p_ids uuid[]) returns void
language sql set search_path = '' as $$
  update public.pieces p set sort_order = x.ord
  from unnest(p_ids) with ordinality as x(id, ord)
  where p.id = x.id;
$$;

-- Fixed-window rate limit. Returns true when the request is allowed. Service role only.
create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count integer;
begin
  insert into public.rate_limits (key, window_start, count) values (p_key, v_start, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into v_count;
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_count <= p_max;
end;
$$;

revoke execute on function public.reserve_order_code(uuid) from public, anon, authenticated;
revoke execute on function public.create_order(text, uuid, text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.set_order_status(uuid, text) from public, anon;
revoke execute on function public.reorder_pieces(uuid[]) from public, anon;
grant execute on function public.reserve_order_code(uuid) to service_role;
grant execute on function public.create_order(text, uuid, text, text, text, boolean) to service_role;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
grant execute on function public.set_order_status(uuid, text) to authenticated, service_role;
grant execute on function public.reorder_pieces(uuid[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('public-images', 'public-images', true, 10485760, array['image/webp', 'image/jpeg']),
  ('originals', 'originals', false, 31457280,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('references', 'references', false, 15728640,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- Public images are readable through the public bucket URL; only admins may change them.
create policy "admin manages public images" on storage.objects
  for all to authenticated
  using (bucket_id = 'public-images' and public.is_admin())
  with check (bucket_id = 'public-images' and public.is_admin());
-- Originals: admin only.
create policy "admin manages originals" on storage.objects
  for all to authenticated
  using (bucket_id = 'originals' and public.is_admin())
  with check (bucket_id = 'originals' and public.is_admin());
-- Commission references: uploaded by visitors through one-time signed upload URLs issued by the
-- server, read by the admin through signed URLs.
create policy "admin reads references" on storage.objects
  for select to authenticated using (bucket_id = 'references' and public.is_admin());
create policy "admin deletes references" on storage.objects
  for delete to authenticated using (bucket_id = 'references' and public.is_admin());
