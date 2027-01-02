# P165 · TEST-REGRESSION — Almond toe navigation assertion

[Task register](../README.md) · [Developer guide](../../DEVELOPMENT.md)

**Status:** IMPLEMENTED — verify  
**Mode:** REGRESSION VERIFIED / FINAL CHECKS PENDING  
**Priority:** Quick, bounded cleanup.

## Cause and fix

The chapter renders Almond toe in both Starting terms and the complete vocabulary unit list. Both use the same chapter and term route. The test's page-wide link query was ambiguous. [Commit 1642e2e](https://github.com/sqqnsn/screenshot-exact/commit/1642e2e63102a5fcae180fbd9be43607ba701e7c) scopes the query to the named Starting terms navigation with Testing Library's `within`. Application behavior and taxonomy were unchanged.

## Verification

On 2 January 2027, the user supplied local Vitest results showing the focused footwear suite passed 2/2 and the full suite passed 202/202 across 28 files. The typecheck screenshot shows `tsc --noEmit` starting without a visible exit result. A successful typecheck exit and `git diff --check` remain unconfirmed.

- [x] Inspect test and component navigation roles.
- [x] Apply scoped test-only patch.
- [x] Focused Vitest suite passed 2/2 under Node.
- [x] Full Vitest suite passed 202/202 across 28 files.
- [ ] Confirm `bun run typecheck` exits successfully.
- [ ] Confirm `git diff --check` passes.

The original 201/202 run is historical evidence. The current full-suite result includes the scoped fix. Close the card after the remaining checks are confirmed.

## Public project evidence

- [January 2 verification notes](../../DEVELOPMENT.md#first-scan-and-extraction-report)
- [Patch revision](https://github.com/sqqnsn/screenshot-exact/commit/1642e2e63102a5fcae180fbd9be43607ba701e7c)
- [Task register](../README.md)
