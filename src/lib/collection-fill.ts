import { z } from "zod";
import { slideTarget } from "./harvester/vogue-slides";
import { importedCollectionUrl } from "./imported-collection-utils";
import { firstViewMatchLimit, firstViewPhotoSchema } from "./firstview-links";

export const fillFields = [
  "fashion_house",
  "designer",
  "collection",
  "season",
  "attribution",
  "model",
  "look_number",
  "image_file",
  "firstview_runway",
  "firstview_detail",
  "angle_link",
  "detail_link",
] as const;
export type FillField = (typeof fillFields)[number];
export const fillLabels: Record<FillField, string> = {
  fashion_house: "Fashion house",
  designer: "Designer",
  collection: "Collection name",
  season: "Season",
  attribution: "Photo credit",
  model: "Model",
  look_number: "Look number",
  image_file: "Save photo to private storage",
  firstview_runway: "firstVIEW runway photo",
  firstview_detail: "firstVIEW close-up",
  angle_link: "Additional runway photo link",
  detail_link: "Close-up link",
};
export const isFirstViewField = (
  field: FillField,
): field is "firstview_runway" | "firstview_detail" =>
  field === "firstview_runway" || field === "firstview_detail";
export const isAngleField = (field: FillField): field is "angle_link" | "detail_link" =>
  field === "angle_link" || field === "detail_link";

export const fillPhotoBatchSize = 4;
export const fillEvidenceKey = "the_eye_collection_review_v1";
export const fillCollectionKey = z
  .string()
  .max(4096)
  .transform(importedCollectionUrl)
  .pipe(z.string());
const sourceLink = z
  .url()
  .max(4096)
  .refine((value) => importedCollectionUrl(value) !== null);
const changeSchema = z
  .object({
    field: z.enum(fillFields),
    value: z.string().min(1).max(4096),
    sourceUrl: sourceLink,
    origin: z.enum(["documented", "title", "url", "visual", "manual"]),
    dismissed: z.boolean().optional(),
  })
  .refine((change) =>
    change.field === "image_file" || isAngleField(change.field) || isFirstViewField(change.field)
      ? sourceLink.safeParse(change.value).success
      : change.value.length <= 500,
  );
export type FillChange = z.infer<typeof changeSchema>;

export const fillReceiptSchema = z.object({
  key: fillCollectionKey,
  expiresAt: z.number().int(),
  pendingSlides: z.array(slideTarget).max(100).optional(),
  firstViewLooks: z
    .array(
      z.object({
        id: z.uuid(),
        look: z.number().int().positive(),
        title: z.string(),
        stamp: z.string(),
      }),
    )
    .max(3000)
    .optional(),
  rows: z
    .array(
      z.object({
        id: z.uuid(),
        title: z.string(),
        stamp: z.string(),
        look: z.number().int().positive().nullable().optional(),
        changes: z
          .array(changeSchema)
          .min(1)
          .max(fillFields.length + 100),
      }),
    )
    .max(3000),
});
export type FillReceipt = z.infer<typeof fillReceiptSchema>;
export const signedReviewSchema = z.object({
  receipt: fillReceiptSchema,
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});
export type SignedReview = z.infer<typeof signedReviewSchema>;

export const fillApprovalSchema = z
  .object({
    ...signedReviewSchema.shape,
    approved: z
      .array(
        z.object({
          id: z.uuid(),
          field: z.enum(fillFields),
          dismiss: z.boolean().optional(),
          value: z.string().max(4096).optional(),
        }),
      )
      .max(3000 * (fillFields.length + 1)),
    firstViewMatches: z
      .array(z.object({ look: z.number().int().positive(), url: firstViewPhotoSchema }))
      .max(firstViewMatchLimit)
      .optional(),
  })
  .refine((value) => value.approved.length > 0 || !!value.firstViewMatches?.length);
export type FillApproval = z.infer<typeof fillApprovalSchema>;

export function fillSaveBatches(approved: FillApproval["approved"]) {
  const hasPhotos = approved.some((item) => item.field === "image_file" && !item.dismiss);
  if (!hasPhotos && approved.length <= 50) return [approved];
  const byReference = new Map<string, FillApproval["approved"]>();
  for (const item of approved) {
    const fields = byReference.get(item.id) ?? [];
    fields.push(item);
    byReference.set(item.id, fields);
  }
  const references = [...byReference.values()];
  const batches: FillApproval["approved"][] = [];
  const batchSize = hasPhotos ? fillPhotoBatchSize : 50;
  for (let start = 0; start < references.length; start += batchSize) {
    batches.push(references.slice(start, start + batchSize).flat());
  }
  return batches;
}

export function jsonFields(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function reviewedModel(metadata: unknown): string | null {
  const value = jsonFields(jsonFields(jsonFields(metadata)[fillEvidenceKey])["model"])["value"];
  return typeof value === "string" && value.trim() ? value : null;
}

export function referenceModel(metadata: unknown) {
  const extracted = jsonFields(jsonFields(metadata)["extraction"])["model"];
  return (
    reviewedModel(metadata) ??
    (typeof extracted === "string" && extracted.trim() ? extracted.trim() : null)
  );
}

export function reviewedFillChanges(metadata: unknown): FillChange[] {
  const raw = jsonFields(jsonFields(metadata)[fillEvidenceKey]);
  return fillFields.flatMap((field) => {
    const result = changeSchema.safeParse({ ...jsonFields(raw[field]), field });
    return result.success ? [result.data] : [];
  });
}

export function readFillList(metadata: unknown, list: "angles" | "dismissed"): FillChange[] {
  const entries = jsonFields(jsonFields(metadata)[fillEvidenceKey])[list];
  if (!Array.isArray(entries)) return [];
  return entries.flatMap((entry) => {
    const change = changeSchema.safeParse(entry);
    return change.success && (list === "dismissed" || isAngleField(change.data.field))
      ? [change.data]
      : [];
  });
}
