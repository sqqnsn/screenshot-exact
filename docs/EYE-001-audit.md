# EYE-001 — Codebase audit

Scope: `sqqnsn/screenshot-exact`, baseline `5d9fc48c1a8c827d1c2500841bcadb273a336817`, audited 2026-12-25. Findings are static unless marked verified. No production deployment, database change, paid service, Lovable prompt, main merge, or history rewrite.

## Results

| Area | Result |
| --- | --- |
| GitHub | Verified private; main was the only branch at baseline and reported unprotected. |
| Credentials | Checked tracked source for common secret/token patterns and .env across available history. No matching private secret identified; this is not a certified exhaustive secret scan. Public Supabase ID, URL and publishable keys are tracked. Runtime secret configuration, previous clones and full historical contents not verified. |
| Dependencies | Bun lockfile checked against manifest; dependency declarations and overrides agree. 675 lock entries. No CI workflow tracked. Full package vulnerability evaluation, install, build, lint and TypeScript checks blocked by unavailable executor. |
| Database | SQL defines owner-scoped RLS, authenticated grants and owner path storage policies; server auth validates bearer claims and uses request-scoped Supabase client. Deployed policies, private bucket existence/visibility, cross-account access and signup settings have not been verified. |
| Harvester | Commons category discovery and manifest adapter, persistent source/job/asset/record tables, lock RPCs, bounded image fetch, hash deduplication and signed preview RPC present. No wired private Sources/Jobs/Harvester interface, no unattended schedule runner; no live retrieval verified. |

## Branch changes

- Scope collection query keys by account and page; preserve per-account invalidation.
- Normalize pagination and cap server page input at 100,000.
- Return an error rather than success if a Harvester control update matches no eligible job.
- Add regression tests for the page and cache-key boundaries and a typecheck script.
- Improve local development instructions and ignore local environment overrides.
- **License and retention policy deliberately untouched at owner direction.** No changes to the source adapters, license helpers, or processor.
- No managed/generated files or schema migrations edited.

## Open findings and blockers

1. High: source/job/asset/record tables grant authenticated users broad write access to their own rows. RLS protects account boundaries but does not make job state, candidates, rights flags or asset metadata trusted. A durable worker contract needs server-controlled mutation permissions, schema constraints, candidate validation and two-user tests. The processor currently casts stored JSON and trusts candidate flags. Coordinate DB changes through approved Lovable-managed workflow; do not apply unreviewed changes to production.
2. High: storage RLS policies refer to archive-images, but bucket creation/private setting is not shown in repository migrations. Verify deployed bucket and signed URL isolation. Never infer production privacy from a GitHub private setting.
3. High: package permissions are self-declared and license text/URL matching is insufficiently strict. Deferred by owner request; do not treat source license claims as independently verified.
4. High: Harvester has no connected frontend or automatic scheduler in this snapshot. Sources and Jobs are public fictional/demo placeholders; private archive is manual collections only. No call site invokes the Harvester RPCs from the UI. Registry/schema allow Commons and package only; no Met implementation present in audited tree despite earlier commit message. Commons uses exact category files, not keyword search or recursive category traversal. No end-to-end image acquisition was observed.
5. Medium: source/job leases and multi-operation processing have race/orphan possibilities. Verify pause/cancel/retry, lease expiry and concurrent dedupe; prevent stale workers from releasing another lease and ensure transactional progress or safe cleanup.
6. Medium: private collection data cache was keyed only by page, now additionally owner-scoped; live session-switch behavior still requires tests.
7. Medium: public sign-up exists in the UI. Confirm whether deployment should be invite-only or single-user. Repository privacy is independent of app access.
8. Medium: main is unprotected; use branch reviews and consider required checks when available.
9. Medium: tracked .env is public config only; don't store secrets there. Earlier public history cannot be revoked by making a repo private. Review GitHub secret scanning, deployment secrets and full history separately; rotate only any actually exposed privileged key.
10. Verification blocker: selected execution environment failed to query capabilities; no shell, dependency install, build, lint, Vitest or live DB access. Existing tests cover demo filtering and root route matching. New tests are present but not run. No vulnerability-free claim. A dependency audit should use Bun's audit tooling; cross-spawn 7.1.2 is outside the affected ranges of reviewed GHSA-3xgq-45jj-v275, GHSA-ghv9-86vm-4v8m, and GHSA-m6qr-m48x-3xhh (not a substitute for full audit).

## Acceptance gate before merge

- Run frozen install, typecheck, lint, tests, production build, dependency audit.
- Verify real auth with two sandbox users, storage isolation and no session cache cross-contamination.
- Confirm actual DB migration state and private bucket; do not edit generated migrations outside Lovable.
- Implement and test Harvester UI, ten genuine permitted records, dedupe and job controls in EYE-002/003. Verify automatic schedules separately.
