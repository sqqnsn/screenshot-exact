# The Eye — VESPRÉ

A private, owner-scoped fashion research archive for studying runway looks, individual garments, construction, and visual vocabulary. The public demo uses fictional research records. The private archive is an early-stage research tool.

## Current capabilities

- Use **Scan collection** for public HTTPS pages and Vogue shows, or import saved HTML. For Vogue, both scan actions show the runway grid first, then check missing labels in separate batches. You can import or review the photos even if slide checks stop. The extraction report counts look numbers, credits and model names separately. Wikimedia Commons has a separate category importer.
- Browse imported runway collections, saved personal collections and paginated references. Inspect and compare documented looks, jump to a numbered look, and manage selections.
- Annotate references with footwear and dress terms. Build individual piece inventories with crops, linked photographs, evidence notes and outfit relationships.
- Use **Fill missing info** on a reviewed public import or a Vogue show. Check source-backed details, choose private photos or extra angle links, and dismiss suggestions you’ve reviewed. D&G Spring 2011 also accepts firstVIEW photo links. Export selected vocabulary or reference metadata as JSON, CSV or Markdown. [Review workflow](docs/EYE-002-manual-harvester.md#fill-missing-info-in-an-imported-collection).
- Study the illustrated dress atlas, footwear vocabulary and initial original footwear plates.

These features are implemented to varying degrees of verification. See the [roadmap](roadmap.md) for current limitations and upcoming work.

## Local development

For the existing Windows archive, follow the [local startup and backup guide](docs/LOCAL-ARCHIVE.md). Verify the local overrides and reuse the Docker containers with explicit loopback bindings before launching the app. The checkout steps below do not provision a private local database.

GitHub repository `sqqnsn/screenshot-exact` is linked to the Lovable project. As of 29 December 2026 the active development branch is `dev/eye-002-manual-harvester`. Check the connected branch and current revision before working.

The app uses TanStack Start, React, TypeScript, Vite, Tailwind, Supabase and Lovable Cloud. Use Bun and the committed lockfile.

~~~sh
git clone https://github.com/sqqnsn/screenshot-exact.git
cd screenshot-exact
git switch dev/eye-002-manual-harvester
bun install --frozen-lockfile
bun run dev
~~~

## Configuration

- Browser configuration uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Server configuration uses `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The tracked public configuration must remain free of private credentials.
- Full Vogue gallery retrieval can use server-side `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_BROWSER_RUN_TOKEN`, or a self-hosted Playwright service with `VOGUE_GALLERY_SERVICE_URL` and `VOGUE_GALLERY_SERVICE_TOKEN`. The static and saved HTML workflows are separate.
- Keep secrets in the managed secret store or ignored local overrides. Never add service-role credentials or browser-service tokens to the repository or a `VITE_` variable.
- See the [developer guide](docs/DEVELOPMENT.md) and [browser service instructions](services/vogue-browser/README.md) for setup, boundaries and troubleshooting.

## Verification

~~~sh
bun run typecheck
bun run lint
bun run test
bun run build
bun audit
~~~

A successful build is insufficient evidence of database authorization, storage permissions, source access or acquisition quality. Verify those separately using an isolated environment, authorized content and two test users where relevant. The browser service also has [offline and Chromium fixture checks](services/vogue-browser/README.md#checks).

## Working with GitHub and Lovable

- Keep the connected branch working, and use fresh branches for risky work. Commits pushed to the branch connected to Lovable sync back to its editor. Never force-push or rewrite published history.
- Read the [standards and mistake register](docs/STANDARDS.md) before editing. Follow [AGENTS.md](AGENTS.md), including Lovable's rules for managed database migrations, generated files, connectors and secrets.
- Preserve ownership boundaries, private media, source attribution and the distinction between documented evidence and researcher interpretation. Public release and redistribution of acquired media require separate review.
- Keep the documentation aligned with behavior. Record the verification actually performed.

## Project documentation

| Document | Purpose |
| --- | --- |
| [Design and Engineering Standards](docs/STANDARDS.md) | Start here for visual review, research integrity, past mistakes and AI handoffs |
| [Roadmap](roadmap.md) | Current status, priorities and acceptance criteria |
| [Eye task register](docs/tasks/README.md) | Individual task cards, completion status, candidates and acceptance gates |
| [Model routing](docs/tasks/MODEL-ROUTING.md) | Recommended models, economical alternatives and standalone contracts |
| [Classification plan](docs/tasks/CLASSIFICATION.md) | Proposed evidence-aware criteria, human review and capped vision-model pilot |
| [Developer guide](docs/DEVELOPMENT.md) | Architecture, data flows, invariants and verification |
| [Local archive](docs/LOCAL-ARCHIVE.md) | Windows startup, backup, recovery and disposable import checks |
| [Changelog](CHANGELOG.md) | Dated development milestones and commit evidence |
| [EYE-001 audit](docs/EYE-001-audit.md) | Initial security audit and its historical verification limits |
| [EYE-002 Harvester](docs/EYE-002-manual-harvester.md) | Manual import workflow and show review |
| [Footwear vocabulary](docs/GLOSSARY-001-footwear.md) | Source snapshot and term IDs |
| [Dress atlas](docs/GLOSSARY-002-dresses.md) | Plate structure, scope and tagging |
| [Export formats](docs/EXPORT-001.md) | Selection, versioned schemas and sharing precautions |
