# MindLarp SSO setup

This is the integration scaffold for the custom console account in
`mindlarp-site` and Supabase Auth in `mindlarp-chat`.

## Identity contract

- The main site's `ml_session` remains host-only.
- Chat's Supabase cookies remain host-only; do not set
  `AUTH_COOKIE_DOMAIN=.mindlarp.com`.
- The main site's authenticated user ID is the canonical identity.
- Chat stores that ID in Supabase Auth `app_metadata.mindlarp_site_user_id`.
- A 60-second random handoff token is stored only as SHA-256 in
  `public.sso_handoffs`; the raw token is consumed once by chat.
- A chat account linked to a different console user is rejected.

## One-time activation

1. Confirm the Supabase project configured in the chat Vercel project.
2. Run [SSO_SETUP.sql](./SSO_SETUP.sql) in that project's SQL editor.
3. Add these server-only variables to the **mindlarp-site** Vercel project:
   - `SUPABASE_URL` — URL of the same Supabase project as chat.
   - `SUPABASE_SERVICE_ROLE_KEY` — service-role/secret key for that project.
4. Ensure the chat project has `SUPABASE_SERVICE_ROLE_KEY`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
   `NEXT_PUBLIC_MAIN_SITE_URL=https://mindlarp.com`.
5. Remove `AUTH_COOKIE_DOMAIN` from the chat Vercel project and redeploy
   both projects.

Never put the service-role key in a `NEXT_PUBLIC_*` variable or browser code.

## Entry points

The console should link to `/api/chat-sso`. Opening chat directly sends
unauthenticated or unlinked sessions through the main site's login and SSO
handoff. This ensures that the main site's account, not an independent chat
OAuth identity, controls the chat session.
