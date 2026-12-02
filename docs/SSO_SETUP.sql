-- MindLarp single-identity SSO bridge.
-- Run once in the SQL editor of the Supabase project configured in mindlarp-chat.
-- This table contains only short-lived, hashed handoff tokens. The raw token
-- exists only in the browser redirect and is consumed once by the chat server.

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
