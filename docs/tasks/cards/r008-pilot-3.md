# R008 · Pilot 3 — Embedded gallery JSON parser

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** OPEN — confirmed defect/blocker  
**Mode:** CONDITIONAL / PARKED OR PARTIAL  
**Evidence:** GitHub — current code/docs  
**Current audit:** Blocked on a real sanitized embedded gallery JSON example; no invented parser. Tree/docs do not establish this specific implementation.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Obtain real permitted sample or defer.

## Work
Request a sanitized real embedded-gallery JSON example from an authorized source, then document shape and fields; make inert parser with schema guards and fixture tests. If no sample, stop with exact requested data.

## Deliverable
JSON schema/map and optional standalone parser

## Acceptance criteria
No script execution; only documented photo/look association; malformed or unknown JSON fails safely; source path recorded.

## Boundaries
Blocked until actual permitted sample; no generic speculative parser.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Astra
- Economical option: Codex / GPT-6.2 Sol first; escalate only a reproduced failure
- Suggested effort / output: Medium first, high if cross-system defect; ≤2k report
- Review or escalation: Cross-file architecture, state or correctness makes rework costly; run actual isolated tests and keep commit scope small.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Historical pilot contract (conditional)
This older contract is preserved only for comparison. Confirm the remaining gap against current code before assigning it.

Read one source's embedded gallery

- [ ] **Hook into** the saved-HTML importer. Only use this prompt with a small, permitted, sanitized JSON sample showing two looks and one detail. Remove tokens, account data and unrelated page state.

```text
Given the gallery JSON sample below, write one pure TypeScript function readGallery(value: unknown) returning {url:string, lookNumber:number|null, credit:string|null, role:'runway'|'detail'|'unknown'}[]. Follow only the gallery structure demonstrated by the sample. Preserve order, keep multiple shots, skip invalid entries, and never invent URLs or metadata. No fetching, script execution or dependencies. If the sample is missing, ask for it and stop. Return code plus two small checks.

[PASTE SANITIZED SAMPLE HERE]
```

**Pass** — Two angles of one look survive. An unrelated banner elsewhere in the JSON never enters the gallery. Route URLs through the existing validator before saving.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/EYE-002-manual-harvester.md

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
