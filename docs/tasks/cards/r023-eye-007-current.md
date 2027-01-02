# R023 · EYE-007 (current) — Research completeness / gap report

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** IMPLEMENTED — verify  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** The two-owner fixture verified signed partial review, explicit approval and reopening. D&G Spring 2012 grid retrieval and the separate subscription stop were verified outside the signed-in UI. [January 2 verification](../../DEVELOPMENT.md#independent-vogue-slide-checks)

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Signed-in D&G review, firstVIEW catalog matching and browser-selected saves remain open. Leave the original 131 untouched.

## Work
Exercise existing Research review / Fill missing info on approved synthetic two-page collection. Inspect missing show fields, credit/model/look, selected private photo and labeled extra angles; dismiss/reapprove and reject stale/foreign owner decisions.

## Deliverable
Gap review verification report

## Acceptance criteria
Missing only eligible fields returned; explicit clears preserved; selected edits leave untouched records intact; no unsupported rights or look claims.

## Boundaries
No bulk repair, live galleries only with permission.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for scripted smoke checks
- Suggested effort / output: Low/medium; ≤1k findings, attach test log
- Review or escalation: Do not regenerate implementation. Run stated acceptance checks with authorized local/browser environment; exact evidence only.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/collection-fill.server.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/collection-fill.server.ts
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
