# R102 · LOCAL-001 (local compatibility) — Local Supabase isolation & compatibility

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** DONE — Git scope  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Local setup scope achieved in f0b80b2: loopback ports, RLS/private bucket, restart, backup/isolated restore, two-owner checks. Browser tests separate.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: No duplicate task; verify current target before tests. Browser validation and hosted deployment separate.

## Work
Verify actual local setup against docs/LOCAL-ARCHIVE.md, do not start over. Inspect local-only browser/server Supabase URLs, Docker bindings, private archive-images bucket, six tables/RLS, two-owner access and non-secret config. Record current environment SHA and backup.

## Deliverable
Reproducible local setup checklist / evidence report

## Acceptance criteria
Services bound IPv4 loopback; hosted untouched; owner denial and private image access verified; no credentials exposed; backup/restart/restore evidence recorded.

## Boundaries
Verified scope in f0b80b2; don't reassign LOCAL-001 or conflate with Ollama.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
