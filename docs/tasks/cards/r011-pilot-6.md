# R011 · Pilot 6 — Group ordered looks

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** COVERED — alias/superseded  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Ordered documented look grouping now exists. Original grouping scope superseded; mixed-show collision remains REF-001.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Verify latest implemented flow; don't reissue as-is.

## Work
Verify cross-page ordered look grouping in one imported collection with 120 mock refs, mixed numbered/unnumbered photo roles and pagination. Distinguish ordering from show-aware identity (REF-001).

## Deliverable
Grouping regression cases

## Acceptance criteria
Documented looks sorted numerically; all pages accessible; unnumbered photos remain separate; same-show views group correctly.

## Boundaries
No reimplementation if current viewer passes; no cross-show merge.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/library.ts
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/components/collection-library.tsx

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
