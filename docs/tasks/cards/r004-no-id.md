# R004 · No ID — Phase II Harvester engineering handoff

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** COVERED — alias/superseded  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Core broad Phase II adapter/job/retention functionality now exists; no proof independently returned Venice handoff. Reuse current implementation; specific acquisition gaps remain.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Verify whether any standalone modules returned; do not reassign entire handoff.

## Work
Map current adapter contracts to original Phase II handoff: source rules, bounded requests, candidate normalization, filtering, deduplication, metadata and queue. Identify only proven deviations using sanitized source fixtures.

## Deliverable
Contract comparison plus narrow defect list

## Acceptance criteria
Each original requirement classified implemented/partial/unverified; test fixture shows stable provenance and bounded acquisition; no duplicate new Harvester.

## Boundaries
No parallel architecture or wholesale replacement.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/CHANGELOG.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/EYE-002-manual-harvester.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/extract-page.ts

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
