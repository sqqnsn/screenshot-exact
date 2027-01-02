# R041 · No ID — Jump to Look (one-credit Lovable task)

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** IMPLEMENTED — verify  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Jump-to-look control integrated and isolated check recorded; current signed-in narrow/mobile flow still open.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Check signed-in mobile rendering.

## Work
Verify existing Jump to Look dropdown uses documented positive look IDs not positions; test Look 12→45, unknown numbering, empty group and mobile at page boundaries.

## Deliverable
Dropdown regression result

## Acceptance criteria
Correct look/photo selected and persisted; inaccessible unrelated collection not listed; keyboard/touch usability.

## Boundaries
One-credit task already implemented; do not dispatch again.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for scripted smoke checks
- Suggested effort / output: Low/medium; ≤1k findings, attach test log
- Review or escalation: Do not regenerate implementation. Run stated acceptance checks with authorized local/browser environment; exact evidence only.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/components/collection-library.tsx
- https://github.com/sqqnsn/screenshot-exact/commit/5b626621

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
