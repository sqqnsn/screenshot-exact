# R105 · No ID (local fixes) — Backup, isolated restore and import recovery

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** DONE — Git scope  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Committed local recovery scope: two disconnected restores, restart/checksum/fingerprint integrity, interrupted import resume, storage retry and cleanup. Local only.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Retain repeatable checks; portable disaster recovery and live browser phase separate.

## Work
Use existing scripts/local-supabase.ps1 and check-local-imports.mjs. Verify documented two isolated restores, original fingerprint/image digests, restart and two-owner tests; use disposable backups/volumes and synthetic interrupted fixture, retry after storage failure and cleanup.

## Deliverable
Restore/recovery verification log and exact commands from guide

## Acceptance criteria
Fingerprint and private bytes preserved; no networked restore; resumed import no extra records; test users cleaned; current branch evidence cited.

## Boundaries
Already verified local scope; never restore over live volume or touch hosted archive.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/scripts/check-local-imports.mjs
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
