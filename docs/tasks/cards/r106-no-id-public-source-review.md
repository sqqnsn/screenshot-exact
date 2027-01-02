# R106 · No ID (public source review) — General public HTTPS collection import

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** IMPLEMENTED — verify  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Public HTTPS import/capture/review and local practice catalogs documented; actual authorized fashion gallery and browser signed-in flow open.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Validate authorized real fashion sources, assess SSRF/browser protections and credit completeness.

## Work
Review bounded public HTTPS page scan and parse5 reader: explicit same-origin pagination, max pages/candidates/HTML/time, lazy placeholders and nested credits, image permission/host/public DNS, unambiguous old/new collection identity, partial warnings. Test approved nonfashion fixtures and a real authorized fashion source only if allowed.

## Deliverable
Source capture coverage and selected-retention evidence report

## Acceptance criteria
Exact candidates and warnings; no private/internal IP fetch, no redirect bypass; chosen photo private, source credit persisted, coverage partial honestly.

## Boundaries
No crawling restricted/paywalled galleries, external rights claims, broad source adapter rewrite.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Astra
- Economical option: Codex / GPT-6.2 Sol for initial read-only inspection
- Suggested effort / output: Medium/high; ≤2k report plus failing test
- Review or escalation: Owner boundaries, secrets, network and data integrity require actual repository/authorization checks; escalate uncertain issues.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/harvester/public-review.server.ts
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/public-review.server.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/public-url.ts
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
