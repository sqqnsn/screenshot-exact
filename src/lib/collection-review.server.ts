import {
  addApprovedFirstViewMatches,
  addFirstViewReview,
  applyCollectionFill,
  addSlideSuggestions,
  pendingSavedSlides,
  loadFillReferences,
  proposeCollectionFill,
  rememberReview,
  type GalleryReview,
} from "./collection-fill.server";
import {
  fillReceiptSchema,
  fillPhotoBatchSize,
  isAngleField,
  type FillApproval,
  type FillField,
  type FillReceipt,
  type SignedReview,
} from "./collection-fill";
import { canonicalVogueCollectionUrl } from "./imported-collection-utils";
import type { SlideBatch, SlideTarget } from "./harvester/vogue-slides";
import { firstViewDgShow } from "./firstview-links";

type Env = Record<string, string | undefined>;
type Client = Parameters<typeof loadFillReferences>[0];
type Scan = {
  review?: GalleryReview;
  total: number;
  sourceLabel: string;
  pagesChecked?: number;
  incomplete: boolean;
  warnings: string[];
};
const localSecret = crypto.randomUUID();

async function reviewProof(userId: string, receipt: FillReceipt, env: Env, signature?: string) {
  const secret =
    env["COLLECTION_REVIEW_SECRET"] ||
    env["CLOUDFLARE_BROWSER_RUN_TOKEN"] ||
    env["VOGUE_GALLERY_SERVICE_TOKEN"] ||
    localSecret;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const message = encoder.encode(JSON.stringify(["the-eye:collection-fill:v1", userId, receipt]));
  if (signature) {
    const bytes = Uint8Array.from(signature.match(/../g) ?? [], (byte) =>
      Number.parseInt(byte, 16),
    );
    if (!(await crypto.subtle.verify("HMAC", key, bytes, message)))
      throw new Error("This review could not be verified. Scan the collection again.");
    return signature;
  }
  const signed = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return Array.from(signed, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function scanCollection(
  client: Client,
  userId: string,
  key: string,
  env: Env,
  read: () => Promise<Scan>,
) {
  const rows = await loadFillReferences(client, userId, key);
  if (!rows.length)
    return {
      ok: false as const,
      message: "This imported collection has no saved references to review.",
    };
  const source = await read();
  if (!source.review && key !== firstViewDgShow) {
    return {
      ok: false as const,
      message: source.warnings[0] ?? "The collection could not be checked.",
    };
  }
  const proposals = source.review
    ? proposeCollectionFill(rows, key, source.review)
    : { rows: [], matchedPhotos: 0, warnings: [], unmatched: [] };
  const combined = addFirstViewReview(rows, key, proposals.rows);
  const pending = source.review && canonicalVogueCollectionUrl(key) && !source.review.accessRestricted
    ? pendingSavedSlides(rows, key, source.review, proposals.unmatched) : [];
  const receipt = fillReceiptSchema.parse({
    key,
    ...(pending.length ? { pendingSlides: pending } : {}),
    expiresAt: Date.now() + 30 * 60_000,
    ...combined,
    rows: rememberReview(rows, combined.rows),
  });
  const signature = await reviewProof(userId, receipt, env);
  return {
    ok: true as const,
    count: rows.length,
    matchedPhotos: proposals.matchedPhotos,
    photosFound: source.total,
    photosChecked: source.review?.photos.length ?? 0,
    sourceLabel: source.sourceLabel,
    pagesChecked: source.pagesChecked ?? null,
    incomplete: source.incomplete,
    unmatched: proposals.unmatched,
    warnings: [...source.warnings, ...proposals.warnings],
    receipt,
    signature,
  };
}

export async function reviewSavedSlides(
  client: Client, userId: string, env: Env, signed: SignedReview, pageUrl: string,
  targets: SlideTarget[], read: () => Promise<SlideBatch>,
) {
  const { receipt, signature } = signed;
  if (receipt.expiresAt <= Date.now() || receipt.key !== pageUrl || !canonicalVogueCollectionUrl(pageUrl))
    throw new Error("This review expired or the show changed.");
  await reviewProof(userId, receipt, env, signature);
  if (targets.some(target => !receipt.pendingSlides?.some(p =>
    p.id === target.id && p.lookNumber === target.lookNumber)))
    throw new Error("These photos are outside the current review.");
  const batch = await read();
  if (!batch.labels.length) return { ...batch, signed };
  const rows = await loadFillReferences(client, userId, pageUrl);
  const updated = fillReceiptSchema.parse(addSlideSuggestions(rows, receipt, batch.labels));
  return { ...batch, signed: { receipt: updated, signature: await reviewProof(userId, updated, env) } };
}

// A receipt describes everything offered. Only the exact submitted choices may
// reach the writer, including when two different URLs have the same role.
export async function saveCollection(client: Client, userId: string, data: FillApproval, env: Env) {
  if (data.receipt.expiresAt <= Date.now())
    throw new Error("This review expired. Scan the collection again.");
  await reviewProof(userId, data.receipt, env, data.signature);
  if (
    data.approved.filter((item) => item.field === "image_file" && !item.dismiss).length >
    fillPhotoBatchSize
  ) {
    throw new Error("Too many photos in one save request. Refresh The Eye and try again.");
  }
  const allowed = new Map(data.receipt.rows.map((row) => [row.id, row]));
  const approved = new Map<string, Set<FillField>>();
  const selected = new Map<string, FillReceipt["rows"][number]>();
  for (const { id, field, value, dismiss } of data.approved) {
    const row = allowed.get(id);
    const change = row?.changes.find(
      (item) =>
        item.field === field && (isAngleField(field) ? item.value === value : value === undefined),
    );
    const previous = selected.get(id);
    if (
      !row ||
      !change ||
      previous?.changes.some((item) => item.field === field && item.value === change.value)
    ) {
      throw new Error("Check the selected suggestions and scan the collection again.");
    }
    const entry = previous ?? { ...row, changes: [] };
    entry.changes.push({ ...change, dismissed: !!dismiss });
    selected.set(id, entry);
    const fields = approved.get(id) ?? new Set<FillField>();
    fields.add(field);
    approved.set(id, fields);
  }
  const receipt = { ...data.receipt, rows: [...selected.values()] };
  const withMatches = data.firstViewMatches?.length
    ? addApprovedFirstViewMatches(receipt, approved, data.firstViewMatches)
    : receipt;
  return applyCollectionFill(client, userId, withMatches, approved);
}
