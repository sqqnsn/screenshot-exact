# R009 · Pilot 4 — Prevent distinct photo merging

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** PARTIAL — gap remains  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** ERR-17/18 removed lazy fallback from identity and fixed shared-file counts. Current extractPage still merges any shared NON-fallback variant under look/role guards; original best-URL-only helper is not fully implemented.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Check original best-URL-or-explicit-variant criterion with two distinct photos sharing a non-fallback secondary URL; narrow fixture before patch.

## Work
Inspect ERR-17/18 fixes and replay two documented looks sharing one exact photo URL versus two different photos sharing a lazy fallback; include same URL with conflicting role. Check storage dedup separately from reference identity.

## Deliverable
Dedup regression report

## Acceptance criteria
Candidate count, reference count and file count match expected; independent looks/roles retained; retry adds zero references; shared placeholder ignored.

## Boundaries
No bulk dedup or deletes in existing archive.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Astra
- Economical option: Codex / GPT-6.2 Sol first; escalate only a reproduced failure
- Suggested effort / output: Medium first, high if cross-system defect; ≤2k report
- Review or escalation: First confirm this exact gap with a current fixture; do not repeat completed pilot scope. Cross-file architecture, state or correctness makes rework costly; run actual isolated tests and keep commit scope small.
- Handoff eligibility: CONDITIONAL — verify need first. Original pure prototype prompt can be used from its embedded contract, but current repo behavior must be checked first; do not commission a duplicate or stale fix.

## Historical pilot contract (conditional)
This older contract is preserved only for comparison. Confirm the remaining gap against current code before assigning it.

Stop different photographs from collapsing into one

- [ ] **Hook into** variant grouping in `extract-page.ts`. Currently any shared variant can cause a merge, including a common fallback image.

```text
Write a pure TypeScript helper canMerge(a,b): boolean. Each input has bestUrl:string, variants:string[], lookNumber:number|null, role:'runway'|'detail'|'backstage'|'editorial'|'unknown'. Reject conflicting documented looks or different known roles. Merge identical best URLs or when one best URL is explicitly listed as a variant of the other. A shared secondary URL alone is insufficient. Preserve URL query strings. Code and three short assertions only.
```

**Pass** — Two different full-size photos sharing a placeholder survive. A thumbnail explicitly tied to its larger version merges. Ambiguous pairs stay separate for review.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/STANDARDS.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/test/harvester-reliability.test.ts
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
