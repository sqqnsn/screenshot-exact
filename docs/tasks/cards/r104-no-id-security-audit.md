# R104 · No ID (security audit) — Pre-publication credentials/security review

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** DONE — artifact only  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** Mixed — Library audit + GitHub hardening  
**Current audit:** Pre-publication review file delivered; current code commits local hardening. Broader SEC-001/002 and CI not complete.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: SEC-001/002 proposed, no publication implied.

## Work
Review repository credential exposure and current local Vite deny rules, tracked env public config vs forbidden server token, Supabase loopback binding, gitignore and server-only secrets. Reference SEC-001/002 for further proposed safeguards.

## Deliverable
Security checklist with exact path categories and redacted findings

## Acceptance criteria
No secret values printed; known intentionally public configuration distinguished; committed fixes vs unverified scanning/CI clear; source archives excluded.

## Boundaries
No repo visibility change, token rotation, or external scanning without authorization.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/LOCAL-ARCHIVE.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/STANDARDS.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/vite.config.ts
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
