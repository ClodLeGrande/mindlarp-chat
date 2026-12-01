-- MindLarp Chat — single gateway, chat modes, coding artifacts.
--
-- 1. Replace the boolean agent_mode with a three-way mode (chat/agent/coding).
-- 2. Remove per-user BYOK providers: the chat now uses one shared MindLarp
--    gateway key (server env), so chat.provider_keys and its references go away.
-- 3. Allow 'code' artifacts produced by the coding agent.
--
-- Subscriptions are read from the site's public.users.billing (shared project);
-- no new subscription table is created here.

-- ---------------------------------------------------------------------------
-- Modes
-- ---------------------------------------------------------------------------
alter table chat.settings
  add column if not exists mode text not null default 'chat'
  check (mode in ('chat', 'agent', 'coding'));
alter table chat.projects
  add column if not exists mode text not null default 'chat'
  check (mode in ('chat', 'agent', 'coding'));
alter table chat.conversations
  add column if not exists mode text not null default 'chat'
  check (mode in ('chat', 'agent', 'coding'));

update chat.settings set mode = case when agent_mode then 'agent' else 'chat' end;
update chat.projects set mode = case when agent_mode then 'agent' else 'chat' end;
update chat.conversations set mode = case when agent_mode then 'agent' else 'chat' end;

alter table chat.settings drop column if exists agent_mode;
alter table chat.projects drop column if exists agent_mode;
alter table chat.conversations drop column if exists agent_mode;

-- ---------------------------------------------------------------------------
-- Remove BYOK providers
-- ---------------------------------------------------------------------------
alter table chat.settings drop column if exists default_provider_key_id;
alter table chat.projects drop column if exists default_provider_key_id;
alter table chat.conversations drop column if exists provider_key_id;

drop table if exists chat.provider_keys;

-- ---------------------------------------------------------------------------
-- Usage: keep agent_mode (used by public views), add granular mode
-- ---------------------------------------------------------------------------
alter table chat.usage_events
  add column if not exists mode text not null default 'chat'
  check (mode in ('chat', 'agent', 'coding'));

update chat.usage_events set mode = case when agent_mode then 'agent' else 'chat' end;

-- ---------------------------------------------------------------------------
-- Coding artifacts
-- ---------------------------------------------------------------------------
alter type chat.artifact_kind add value if not exists 'code';
