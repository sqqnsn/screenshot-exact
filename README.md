# The Eye — VESPRÉ

Private fashion research archive and public fictional demo built with TanStack Start, Supabase and Lovable.

## Local development

This repository commits a Bun lockfile. Use Bun for reproducible installs and keep that lockfile in sync with dependency changes.

```sh
git clone https://github.com/sqqnsn/screenshot-exact.git
cd screenshot-exact
git switch dev/eye-001-audit
bun install --frozen-lockfile
bun run dev
```

## Verification

```sh
bun run typecheck
bun run lint
bun run test
bun run build
bun audit
```

Do not treat a successful build as evidence of database authorization or live image acquisition. Test those separately with an isolated non-production database and two test users.

## Configuration and deployment safety

- The tracked `.env` contains only public Supabase configuration. Never add private keys, service-role credentials, cron secrets or database passwords to it, including variables prefixed with `VITE_`.
- Use ignored local environment overrides and managed secrets, as appropriate.
- Do not edit generated files or database migrations manually; see `AGENTS.md`.
- Work in development branches. Pushing to Lovable's connected `main` branch syncs changes back to the editor. Do not force-push or deploy unverified changes.

The current audit is documented in `docs/EYE-001-audit.md`.
