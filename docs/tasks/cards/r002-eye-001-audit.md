# R002 · EYE-001 (audit) — Initial repository / owner boundary audit

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** DONE — Git scope  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Initial owner-boundary audit done; Jan 1 documented local two-owner restriction, private bucket, loopback/restore. Browser privacy regression is a separate future check.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Repeat browser session switching and signed-media privacy; hosted conditions unverified.

## Work
Review archive server functions, RLS, private storage signing and session routing. Use two disposable accounts and record allowed/denied cases, hard reload and expired or foreign URLs. Compare local status against Jan 1 local isolation results.

## Deliverable
Owner-boundary test matrix and findings

## Acceptance criteria
Unauthenticated and wrong-owner requests denied; authorized test account can reopen its own reference; no real archive data disclosed.

## Boundaries
No credential values, real archive writes or production changes.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/docs/EYE-001-audit.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
