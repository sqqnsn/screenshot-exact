# P165 · TEST-REGRESSION — Almond toe navigation assertion

[Task register](../README.md) · [Developer guide](../../DEVELOPMENT.md)

**Status:** IMPLEMENTED — pending verification  
**Mode:** REPO PATCH APPLIED / TEST PENDING  
**Priority:** Quick, bounded cleanup; do before unrelated refactors.  
**Evidence:** The January 2 full Vitest run reported 201/202 passing, with the existing failure at `src/test/footwear-learning-view.test.tsx:33`. Test-only patch [1642e2e](https://github.com/sqqnsn/screenshot-exact/commit/1642e2e63102a5fcae180fbd9be43607ba701e7c) scopes the Almond toe query to Starting terms. Source inspection confirms separate starting and unit-list navigation paths. Focused/full Vitest, typecheck and local diff check remain pending; no new passing result claimed.

## Cause and scope

In the toe chapter, `ChapterStudy` renders "Almond toe" in the `Starting terms` navigation and in the complete vocabulary unit list. Both link to the chapter/term route and can legitimately coexist. The test uses `screen.getByRole('link', { name: 'Almond toe' })`, which assumes exactly one match in the entire document. Confirm this is the actual observed failure in the current checkout; do not assume that an ambiguous query proves a UI bug.

## Prerequisites

Current development branch and installed project dependencies. Read [AGENTS.md](../../../AGENTS.md), inspect [the test](../../../src/test/footwear-learning-view.test.tsx) and [ChapterStudy](../../../src/components/footwear-atlas.tsx). This requires repo access for actual verification, but the proposed patch is self-contained. No source photos, taxonomy research, credentials, database or live provider calls are needed.

## Targeted fix

1. Reproduce the focused failing test before editing.
2. Confirm the two links serve the distinct starting-navigation and unit-list roles and target the same canonical term, `shoe:almond-toe`. If a duplicate or wrong target actually exists inside the starting navigation, stop and report that product defect instead.
3. In **only** `src/test/footwear-learning-view.test.tsx`, add `within` to the existing Testing Library import and scope the assertion to the named navigation. Reuse that navigation for the presence assertion if useful.

```tsx
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'

// In "opens a chapter and its starting term without changing the vocabulary":
const startingTerms = screen.getByRole('navigation', { name: 'Starting terms' })
expect(startingTerms).toBeTruthy()
expect(within(startingTerms).getByRole('link', { name: 'Almond toe' })).toBeTruthy()
```

Do not loosen the test to `getAllByRole` or pick the first arbitrary page match. The scoped query must still fail if the intended navigation is missing, ambiguous or lacks the expected link.

## Verification

- `bun run test src/test/footwear-learning-view.test.tsx` (record the pre-change failure and post-change result).
- `bun run test` (record actual passing/failing counts; 201/202 was the prior result, not a guarantee).
- `bun run typecheck` and `git diff --check`.
- Review the diff for only the intended test import/assertion. No changes to component behavior, glossary identifiers, taxonomy, illustrated plates, navigation or archive data. If any check fails, report it clearly; do not expand scope or skip assertions.

## Deliverable / acceptance

One test-only patch, exact verification results, and a commit checkpoint. Mark P165 complete only if the scoped regression is fixed and documented; if another failure appears, record it separately. Update the task index and changelog with actual evidence once completed. Do not commit or push implementation without user authorization.

## Model recommendation

- Quality-first / economical: **Codex / GPT-6 Luna**, low reasoning, narrowly scoped edit and test runs.
- Escalate to **Sol** only if reconfirmation shows an actual UI behavior defect or unexpected test failure.
- Handoff eligibility: **REPO + TEST**; not a no-context execution task. Run locally without paid API calls.

## Public project evidence

- [January 2 verification](../../DEVELOPMENT.md#first-scan-and-extraction-report)
- [Scrape fix revision](https://github.com/sqqnsn/screenshot-exact/commit/39b02aad7caa2578a2e4c30f600ddf20eccee4e0)
- [Task register](../README.md)


## Completion checklist — 2 January 2027

- [x] Inspect test and component navigation roles.
- [x] Apply scoped test-only patch.
- [ ] Reproduce pre-change failure locally (historical failure recorded).
- [ ] Run focused Vitest, full Vitest, typecheck and git diff --check.
- [ ] Close task after verification.
