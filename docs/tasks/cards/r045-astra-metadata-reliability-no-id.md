# R045 · Astra Metadata Reliability (no ID) — Review full metadata reliability path

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** DONE — Git scope  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Astra scoped review/fixes and offline checks documented at af3cd329; later Jan 1 local APIs verified. Original review delivered; M16 is explicit remaining browser test.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: M16 browser hard reload/mobile, live fashion gallery and Commons; 1 unrelated Almond toe assertion open.

## Work
Review entire metadata flow through existing branch: incomplete galleries, conflicting season/house/designer and provenance, queued selection, duplicate and stale replay, export. Use committed local check results, target remaining M16 UI.

## Deliverable
Review report of fixed/verified/unverified and minimal actual defect patch if needed

## Acceptance criteria
No reimport or schema change; local/API results cited; browser and live fashion gate explicit; unknown stays unknown.

## Boundaries
No duplicate Astra review or unrelated refactor.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/commit/af3cd329d1d5a6931609751cda73871ffd022a40
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
