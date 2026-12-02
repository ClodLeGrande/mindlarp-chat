# MindLarp SSO setup

This is the single-identity SSO scaffold for the custom console account in
`mindlarp-site` and Supabase Auth in `mindlarp-chat`.

## Identity contract

- The main site's `ml_session` remains host-only.
- Chat's Supabase cookies remain host-only; no shared `.mindlarp.com` cookie.
- The main site's user ID is the canonical identity.
- Chat stores that ID in `app_metadata.mindlarp_site_user_id`.
- `sso_identity_links` enforces a permanent one-to-one mapping between the
  console user and the Supabase Auth user.
- Handoff tokens are random, stored only as SHA-256 hashes, expire after
  60 seconds, and are consumed atomically once.
- A chat account already linked to another console user is rejected.

## Activation — one coordinated cutover

1. The chat production project was verified as `cpavdkcfwtevchmclfag`.
2. The additive SSO migration `20261202072228_mindlarp_single_identity_sso` has already been applied and verified in that project. Keep [SSO_SETUP.sql](./SSO_SETUP.sql) as the repeatable reference.
3. Add these server-only variables to **mindlarp-site**:
   - `SUPABASE_URL` — URL of the same Supabase project as chat.
   - `SUPABASE_SERVICE_ROLE_KEY` — service-role/secret key for that project.
   - `MINDLARP_SSO_ENABLED=true`.
4. Add `MINDLARP_SSO_REQUIRED=true` to **mindlarp-chat**.
5. Ensure chat has `SUPABASE_SERVICE_ROLE_KEY`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
   `NEXT_PUBLIC_MAIN_SITE_URL=https://mindlarp.com`.
6. Remove `AUTH_COOKIE_DOMAIN` from the chat Vercel project.
7. Redeploy both projects together.

Until the flags are enabled, the existing chat sign-in flow remains available.
Never put the service-role key in a `NEXT_PUBLIC_*` variable or browser code.

## Entry points

All main-site chat buttons now enter through `/api/chat-sso`. During the
cutover, this endpoint routes to the existing chat until SSO is enabled. Once
enabled, unauthenticated visitors sign into the main site first, then return
through the one-time handoff.
