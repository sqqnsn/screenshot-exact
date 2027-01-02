# R010 · Pilot 5 — Persist approved batch progress beyond 50

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** PARTIAL — gap remains  
**Mode:** CONDITIONAL / PARKED OR PARTIAL  
**Evidence:** GitHub — current code/docs  
**Current audit:** Old 50 limit removed; current HTML importer selects up to 100 and clears input/selection on save. Same-preview >100 continuation absent; only revisit with real need.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Update contract only if user needs >100 selected photos; avoid reissuing old 50 limit.

## Work
Check 100-image current review cap, save-clears-input behavior and repeatable source import. Design a resumable reviewed batch >100 only if user confirms actual need, preserving explicit selections and job cursor state.

## Deliverable
Scoped continuation design and acceptance fixture

## Acceptance criteria
Interrupted selection remains exactly selected; resume not a new import; cap and partial progress explicit; no repeated writes.

## Boundaries
Old 50 cap is superseded; stop unless >100 need established.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Astra
- Economical option: Codex / GPT-6.2 Sol first; escalate only a reproduced failure
- Suggested effort / output: Medium first, high if cross-system defect; ≤2k report
- Review or escalation: First confirm this exact gap with a current fixture; do not repeat completed pilot scope. Cross-file architecture, state or correctness makes rework costly; run actual isolated tests and keep commit scope small.
- Handoff eligibility: CONDITIONAL — verify need first. Original pure prototype prompt can be used from its embedded contract, but current repo behavior must be checked first; do not commission a duplicate or stale fix.

## Historical pilot contract (conditional)
This older contract is preserved only for comparison. Confirm the remaining gap against current code before assigning it.

Keep the remainder of a large show

- [ ] **Hook into** the HTML selection and save flow. The pilot displays at most 100 candidates and saves up to 50 at once. Saving currently clears the selection and input. This helper tackles the 50-per-save limit only.

```text
Write a small pure TypeScript function nextBatch(orderedIds:number[], savedIds:number[], limit=50) returning {next:number[], remaining:number[]}. IDs are stable sourceOrder values for user-approved images. Preserve order, remove duplicates, skip confirmed saves, and reject limits outside 1–50. No fetching or persistence. Provide assertions for 63 approved images, resuming after 50 saves, and retrying a failed save. Code only.
```

**Pass** — The first save handles 50 and leaves 13 available. A failed save loses nothing. Integration must keep the page loaded and mark only confirmed saves. Multi-page galleries and the 100-candidate ceiling are separate work.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/components/harvester-html-import.tsx
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/src/components/harvester-html-import.tsx
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/components/harvester-html-import.tsx

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
