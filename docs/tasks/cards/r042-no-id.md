# R042 · No ID — Gallery assignment and selection correction

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** IMPLEMENTED — verify  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Selection correction committed and stable IDs/page-filter reset documented. Cross-view/mobile regression not verified in this audit.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Mobile and cross-view regression checks.

## Work
Verify stable checkbox IDs in collection gallery and across pages/filter changes; assign/remove selected subset, count accurately, confirm clears and sync with archive.

## Deliverable
Selection and assignment test report

## Acceptance criteria
Only checked IDs acted on, count correct and no hidden selections; reload and mobile parity; delete not accidental.

## Boundaries
No destructive test on user's archive.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for scripted smoke checks
- Suggested effort / output: Low/medium; ≤1k findings, attach test log
- Review or escalation: Do not regenerate implementation. Run stated acceptance checks with authorized local/browser environment; exact evidence only.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/components/collection-library.tsx
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/test/collection-library.test.tsx
- https://github.com/sqqnsn/screenshot-exact/commit/21b3b6ae

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
