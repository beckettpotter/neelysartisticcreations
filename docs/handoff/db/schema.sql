-- Starting schema for Supabase (Postgres). Review and adapt.
-- Public visitors never write directly: public forms and checkout go through server routes using the service role,
-- with validation, honeypot and rate limiting. Admin access is checked against the admins table.

create extension if not exists pgcrypto;

create table admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function is_admin() returns boolean
language sql stable security definer as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

create table pieces (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  kind text not null check (kind in ('watercolor','card')),
  title text not null,
  description text,
  subject text,
  size text,
  year text,
  price_cents integer check (price_cents is null or price_cents >= 0),
  status text not null default 'available'
    check (status in ('available','reserved','sold','not_for_sale')),
  alt_text text not null,
  image_path text not null,        -- optimized public image in storage
  original_path text,              -- private original upload
  featured boolean not null default false,
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on pieces (kind, published, sort_order);

create table orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,       -- e.g. N-4F2A, shown to the buyer and used in the Zelle memo
  piece_id uuid not null references pieces(id),
  piece_title text not null,       -- snapshot at order time
  amount_cents integer not null check (amount_cents >= 0),
  buyer_name text not null,
  buyer_email text not null,
  note text,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','paid','shipped','cancelled')),
  created_at timestamptz not null default now()
);

create table inquiries (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('message','commission')),
  name text not null,
  email text not null,
  phone text,
  topic text,                      -- messages
  project_type text,               -- commissions
  size text,
  budget text,
  needed_by date,
  message text not null,
  reference_image_path text,       -- private storage
  status text not null default 'New',
  notes text,
  created_at timestamptz not null default now()
);

-- Single-row site settings: content, commission settings, theme, page visibility, zelle. See content/site-defaults.json.
create table site_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table admins enable row level security;
alter table pieces enable row level security;
alter table orders enable row level security;
alter table inquiries enable row level security;
alter table site_settings enable row level security;

-- Public: read published pieces and the public parts of settings (strip anything private in the API layer).
create policy "public reads published pieces" on pieces for select using (published = true);
create policy "admin all pieces" on pieces for all using (is_admin()) with check (is_admin());

create policy "admin all orders" on orders for all using (is_admin()) with check (is_admin());
create policy "admin all inquiries" on inquiries for all using (is_admin()) with check (is_admin());

create policy "public reads settings" on site_settings for select using (true);
create policy "admin writes settings" on site_settings for all using (is_admin()) with check (is_admin());

-- Storage buckets to create:
--   public-images   (public read)  optimized display images and thumbnails
--   originals       (private)      full-size originals, admin only
--   references      (private)      commission reference images, admin only via signed URLs
-- Note: the zelle contact in site_settings is shown to buyers in the checkout dialog only, so serve it from the checkout API
-- rather than exposing the whole settings row if you prefer to keep it out of the page source.
