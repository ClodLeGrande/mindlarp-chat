# MindLarp account and service synchronization

The main website and console live in `ClodLeGrande/mindlarp-site`.
The chat lives in `ClodLeGrande/mindlarp-chat` at `https://chat.mindlarp.com`.

The console currently has its own `ml_session` authentication backed by the
main site's Postgres store. Chat uses Supabase Auth. They do not share a session cookie.

The supported integration is a server-side one-time SSO bridge:
- The main site's authenticated user ID is the canonical identity.
- The main site inserts a short-lived SHA-256 token hash into `public.sso_handoffs`.
- Chat atomically consumes the token and establishes its own Supabase session.
- `public.sso_identity_links` enforces one-to-one mapping between a console user ID and a Supabase Auth user ID.
- Cookies remain host-only on both sites; no `.mindlarp.com` cookie domain.

See [SSO_SETUP.md](./SSO_SETUP.md) and [SSO_SETUP.sql](./SSO_SETUP.sql) for
the activation checklist and database setup. Feature flags keep existing
chat login available until both projects are configured and cut over together.