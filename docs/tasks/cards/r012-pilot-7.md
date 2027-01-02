# R012 · Pilot 7 — Draft collection from metadata

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** COVERED — alias/superseded  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Collection metadata draft/review and grouping implemented under metadata workflow; not a new separate parser. M16 browser acceptance remains.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Verify latest implemented flow; don't reissue as-is.

## Work
Review draft collection metadata from extracted page, title, structured fields and URL. Confirm conflicts are shown before saving and intentional blanks survive reload. Reuse M16 existing rules.

## Deliverable
Metadata draft-to-library verification checklist

## Acceptance criteria
Reviewed values/evidence persist together; unknown designer stays unknown; correct collection key retains original source URL.

## Boundaries
Do not repair existing 131 references or start new schema.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/imported-collection-utils.ts

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
