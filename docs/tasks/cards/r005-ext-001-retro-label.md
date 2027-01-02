# R005 · EXT-001 (retro-label) — Portable extractor pilot

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** COVERED — alias/superseded  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Original portable extractor returned; current extraction/review code is integrated. Exact module equivalence unproven; compare targeted defects only.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Only reconcile defects in current code, not old module wholesale.

## Work
Compare portable Cheerio extractor pilot with current saved HTML and public parse5 readers. Map image candidate fields (URL variants, credit, look, dimensions, provenance), metadata and content to existing types. Demonstrate any real remaining mismatch using a fixture.

## Deliverable
Mapping table and minimal regression case

## Acceptance criteria
Equivalent valid candidates preserve documented facts; uncertain fields remain null; unknown/unsafe URLs not admitted; missing module not automatically treated as defect.

## Boundaries
Do not paste legacy extractor wholesale.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/public-review.server.ts
- https://github.com/sqqnsn/screenshot-exact/commit/e1de55c4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
