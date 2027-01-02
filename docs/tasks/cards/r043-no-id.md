# R043 · No ID — Collection metadata extraction repair

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** IMPLEMENTED — verify  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Collection metadata repair exists and local API/replay confirmed; current browser/mobile/real source acceptance remains M16.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Browser reload/mobile/live fashion and Commons acceptance open; original historical records untouched.

## Work
Compare metadata extraction repair and af3cd329 against f0b80b2; run M16 only for remaining browser fields. Test structured/title/URL evidence, explicit conflict choice, selection and partial warning.

## Deliverable
Metadata verification delta

## Acceptance criteria
Confirmed values and evidence remain after save/reload; explicit clears stay blank; historical 131 untouched; native/fixture vs live checks distinguished.

## Boundaries
No rebuild or backfill; local M16/API already passed.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for scripted smoke checks
- Suggested effort / output: Low/medium; ≤1k findings, attach test log
- Review or escalation: Do not regenerate implementation. Run stated acceptance checks with authorized local/browser environment; exact evidence only.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
