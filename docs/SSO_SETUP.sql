-- MindLarp single-identity SSO bridge.
-- Run once in the SQL editor of the Supabase project configured in mindlarp-chat.

create table if not exists public.sso_handoffs (
  token_hash text primary key,
  site_user_id text not null,
  email text not null,
  display_name text not null default '',
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.sso_handoffs
  add column if not exists site_user_id text;

create index if not exists sso_handoffs_expires_idx
  on public.sso_handoffs (expires_at);

alter table public.sso_handoffs enable row level security;
revoke all on table public.sso_handoffs from anon, authenticated;
grant all on table public.sso_handoffs to service_role;

-- Permanent one-to-one mapping: one console identity <-> one chat identity.
create table if not exists public.sso_identity_links (
  site_user_id text primary key,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sso_identity_links enable row level security;
revoke all on table public.sso_identity_links from anon, authenticated;
grant all on table public.sso_identity_links to service_role;
