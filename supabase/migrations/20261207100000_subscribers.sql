-- Email list (open question 11): visitors can leave their email to hear about new work.
-- Only the service role inserts (from /api/subscribe after validation and rate limiting);
-- admins read and delete from the studio.
create table public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254),
  created_at timestamptz not null default now()
);
create unique index subscribers_email_key on public.subscribers (lower(email));
create index subscribers_created_idx on public.subscribers (created_at desc);

alter table public.subscribers enable row level security;

create policy "admin reads subscribers" on public.subscribers
  for select to authenticated using (public.is_admin());
create policy "admin deletes subscribers" on public.subscribers
  for delete to authenticated using (public.is_admin());

-- Admins can list who else has studio access (open question 10). Adding and removing members
-- goes through the service role after an admin check in the studio.
create policy "admins read all admins" on public.admins
  for select to authenticated using (public.is_admin());
