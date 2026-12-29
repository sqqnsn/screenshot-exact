// src/lib/research-completeness.ts
import type { RefRow } from './exports/export-references';
import type { Json } from '@/integrations/supabase/types';
import { documentedLook } from './library';
import { glossaryTagKey, glossaryTagsInput } from './footwear-glossary';
import { canonicalVogueCollectionUrl } from './imported-collection-utils';

export type ResearchCompletenessScopeKind =
  | 'page'
  | 'selection'
  | 'collection'
  | 'archive';

export interface ResearchCompletenessScope {
  readonly kind: ResearchCompletenessScopeKind;
  readonly expectedCount?: number;
  readonly truncated?: boolean;
}

export type ResearchCompletenessRow = Readonly<Pick<
  RefRow,
  | 'id'
  | 'fashion_house'
  | 'designer'
  | 'collection'
  | 'season'
  | 'attribution'
  | 'sequence_kind'
  | 'look_number'
>> & {
  readonly raw_metadata?: Json | null;
  readonly source_url?: string | null;
};

export interface MetadataFieldReport {
  readonly missing: number;
  readonly missingIds: readonly string[];
}

export interface ResearchCompletenessReport {
  readonly scope: {
    readonly kind: ResearchCompletenessScopeKind;
    readonly expectedCount: number | null;
    readonly truncated: boolean;
    readonly coverage: 'archive' | 'partial';
    readonly coverageReasons: readonly string[];
  };
  readonly uniqueReferences: number;
  readonly duplicateIds: readonly string[];
  readonly checks: {
    readonly credits: {
      readonly assessed: number;
      readonly supplied: number;
      readonly missing: number;
      readonly missingIds: readonly string[];
    };
    readonly metadata: {
      readonly assessed: number;
      readonly fields: {
        readonly fashion_house: MetadataFieldReport;
        readonly designer: MetadataFieldReport;
        readonly collection: MetadataFieldReport;
        readonly season: MetadataFieldReport;
      };
    };
    readonly numbering: {
      readonly assessed: number;
      readonly documented: number;
      readonly numbered: number;
      readonly invalidDocumented: number;
      readonly undocumented: number;
      readonly distinctKnownLooks: number;
      readonly numberedWithoutKnownShow: number;
      readonly invalidDocumentedIds: readonly string[];
      readonly undocumentedIds: readonly string[];
      readonly numberedWithoutKnownShowIds: readonly string[];
    };
    readonly classification: {
      readonly assessed: number;
      readonly tagged: number;
      readonly untagged: number;
      readonly invalid: number;
      readonly unavailable: number;
      readonly untaggedIds: readonly string[];
      readonly invalidIds: readonly string[];
      readonly unavailableIds: readonly string[];
    };
  };
  readonly review: readonly {
    readonly id: string;
    readonly reasons: readonly string[];
  }[];
  readonly affectedReferences: number;
}

type Classification = 'tagged' | 'untagged' | 'invalid' | 'unavailable';
type MetadataField = 'fashion_house' | 'designer' | 'collection' | 'season';

const METADATA_FIELDS: readonly MetadataField[] = [
  'fashion_house',
  'designer',
  'collection',
  'season',
];

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortIds(ids: readonly string[]): string[] {
  return Array.from(new Set(ids)).sort(compareIds);
}

function isPositiveSafeInteger(value: number | null): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isMissingCredit(attribution: string): boolean {
  if (typeof attribution !== 'string') return true;
  const normalized = attribution.trim().toLowerCase();
  return normalized === '' || normalized === 'credit not documented';
}

function isBlank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim() === '';
}

function isJsonObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function classifyRawMetadata(
  rawMetadata: Json | null | undefined,
): Classification {
  if (rawMetadata === undefined) return 'unavailable';
  if (!isJsonObject(rawMetadata)) return 'invalid';

  if (!Object.hasOwn(rawMetadata, glossaryTagKey)) return 'untagged';
  const envelope = rawMetadata[glossaryTagKey];
  if (!isJsonObject(envelope)) return 'invalid';

  const parsed = glossaryTagsInput.safeParse(envelope['tags']);
  if (!parsed.success) return 'invalid';

  return parsed.data.length === 0 ? 'untagged' : 'tagged';
}

/**
 * Summarize the first occurrence of each reference ID. Archive coverage refers
 * to the rows received, even when a particular check has less data available.
 * Credit presence alone establishes neither authorship nor permission to use.
 */
export function buildResearchCompleteness(
  rows: readonly ResearchCompletenessRow[],
  scope: ResearchCompletenessScope,
): ResearchCompletenessReport {
  const seen = new Set<string>();
  const uniqueRows: ResearchCompletenessRow[] = [];
  const duplicateIdSet = new Set<string>();

  for (const row of rows) {
    if (seen.has(row.id)) {
      duplicateIdSet.add(row.id);
      continue;
    }
    seen.add(row.id);
    uniqueRows.push(row);
  }

  const duplicateIds = sortIds(Array.from(duplicateIdSet));
  const reviewReasons = new Map<string, string[]>();

  const addReviewReason = (id: string, reason: string): void => {
    const existing = reviewReasons.get(id);
    if (existing === undefined) {
      reviewReasons.set(id, [reason]);
      return;
    }
    if (!existing.includes(reason)) existing.push(reason);
  };

  const creditMissingIds: string[] = [];
  let creditSupplied = 0;

  const metadataMissingIds: Record<MetadataField, string[]> = {
    fashion_house: [],
    designer: [],
    collection: [],
    season: [],
  };

  let documented = 0;
  let numbered = 0;
  let invalidDocumented = 0;
  let undocumented = 0;

  const invalidDocumentedIds: string[] = [];
  const undocumentedIds: string[] = [];
  const numberedWithoutKnownShowIds: string[] = [];
  const knownLooks = new Set<string>();

  let tagged = 0;
  let untagged = 0;
  let invalidClassification = 0;
  let unavailableClassification = 0;

  const untaggedIds: string[] = [];
  const invalidClassificationIds: string[] = [];
  const unavailableClassificationIds: string[] = [];

  for (const row of uniqueRows) {
    const id = row.id;

    if (isMissingCredit(row.attribution)) {
      creditMissingIds.push(id);
      addReviewReason(id, 'credit.missing');
    } else {
      creditSupplied += 1;
    }

    for (const field of METADATA_FIELDS) {
      if (isBlank(row[field])) {
        metadataMissingIds[field].push(id);
        addReviewReason(id, `metadata.missing.${field}`);
      }
    }

    // Use the same exact sequence marker as documentedLook. An imported
    // order or an undocumented row may still carry a stored look number.
    const look = documentedLook(row);
    if (row.sequence_kind === 'documented') {
      documented += 1;

      if (isPositiveSafeInteger(look)) {
        numbered += 1;

        const canonicalShowUrl = canonicalVogueCollectionUrl(row.source_url);
        if (canonicalShowUrl === null) {
          numberedWithoutKnownShowIds.push(id);
          // A projection can omit the source field. Count the ungrouped
          // photo, but only send an explicitly supplied bad source to review.
          if (row.source_url !== undefined) {
            addReviewReason(id, 'numbering.unknown_show');
          }
        } else {
          knownLooks.add(`${canonicalShowUrl}\u0000${String(look)}`);
        }
      } else {
        invalidDocumented += 1;
        invalidDocumentedIds.push(id);
        addReviewReason(id, 'numbering.invalid_documented');
      }
    } else {
      undocumented += 1;
      undocumentedIds.push(id);
      addReviewReason(id, 'numbering.undocumented');
    }

    const classification = classifyRawMetadata(row.raw_metadata);

    if (classification === 'tagged') {
      tagged += 1;
    } else if (classification === 'untagged') {
      untagged += 1;
      untaggedIds.push(id);
      addReviewReason(id, 'classification.untagged');
    } else if (classification === 'invalid') {
      invalidClassification += 1;
      invalidClassificationIds.push(id);
      addReviewReason(id, 'classification.invalid');
    } else {
      unavailableClassification += 1;
      unavailableClassificationIds.push(id);
    }
  }

  const uniqueReferences = uniqueRows.length;
  const expectedCount = scope.expectedCount ?? null;
  const truncated = scope.truncated === true;

  const coverageReasons: string[] = [];

  if (scope.kind !== 'archive') {
    coverageReasons.push('coverage.scope_not_archive');
  }
  if (truncated) {
    coverageReasons.push('coverage.truncated');
  }
  if (expectedCount === null) {
    coverageReasons.push('coverage.unknown_full_total');
  } else if (expectedCount !== uniqueReferences) {
    coverageReasons.push('coverage.count_mismatch');
  }

  const archiveWide = coverageReasons.length === 0;

  const review = Array.from(reviewReasons.entries())
    .map(([id, reasons]) => ({ id, reasons: [...reasons] }))
    .sort((a, b) => compareIds(a.id, b.id));

  return {
    scope: {
      kind: scope.kind,
      expectedCount,
      truncated,
      coverage: archiveWide ? 'archive' : 'partial',
      coverageReasons,
    },
    uniqueReferences,
    duplicateIds,
    checks: {
      credits: {
        assessed: uniqueReferences,
        supplied: creditSupplied,
        missing: creditMissingIds.length,
        missingIds: sortIds(creditMissingIds),
      },
      metadata: {
        assessed: uniqueReferences,
        fields: {
          fashion_house: {
            missing: metadataMissingIds.fashion_house.length,
            missingIds: sortIds(metadataMissingIds.fashion_house),
          },
          designer: {
            missing: metadataMissingIds.designer.length,
            missingIds: sortIds(metadataMissingIds.designer),
          },
          collection: {
            missing: metadataMissingIds.collection.length,
            missingIds: sortIds(metadataMissingIds.collection),
          },
          season: {
            missing: metadataMissingIds.season.length,
            missingIds: sortIds(metadataMissingIds.season),
          },
        },
      },
      numbering: {
        assessed: uniqueReferences,
        documented,
        numbered,
        invalidDocumented,
        undocumented,
        distinctKnownLooks: knownLooks.size,
        numberedWithoutKnownShow: numberedWithoutKnownShowIds.length,
        invalidDocumentedIds: sortIds(invalidDocumentedIds),
        undocumentedIds: sortIds(undocumentedIds),
        numberedWithoutKnownShowIds: sortIds(numberedWithoutKnownShowIds),
      },
      classification: {
        assessed: tagged + untagged + invalidClassification,
        tagged,
        untagged,
        invalid: invalidClassification,
        unavailable: unavailableClassification,
        untaggedIds: sortIds(untaggedIds),
        invalidIds: sortIds(invalidClassificationIds),
        unavailableIds: sortIds(unavailableClassificationIds),
      },
    },
    review,
    affectedReferences: review.length,
  };
}
