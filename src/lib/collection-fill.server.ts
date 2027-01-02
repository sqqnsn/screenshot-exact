import { slideTargets, voguePhotoIdentity, type SlideLabel } from "./harvester/vogue-slides";
import { validSlideSource } from "./harvester/slide-source";
export { voguePhotoIdentity } from "./harvester/vogue-slides";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  fillEvidenceKey,
  isAngleField,
  readFillList,
  isFirstViewField,
  jsonFields,
  referenceModel,
  reviewedFillChanges,
  type FillApproval,
  type FillChange,
  type FillField,
  type FillReceipt,
} from "./collection-fill";
import {
  dgLookOneLinks,
  firstViewDgShow,
  firstViewLinksKey,
  firstViewPhoto,
  readFirstViewLinks,
  type FirstViewLink,
} from "./firstview-links";
import { canonicalVogueCollectionUrl, importedCollectionKey } from "./imported-collection-utils";
import { matchesShowLabel, suggestShow } from "./harvester/show-metadata";
import type { PublicReview, PublicReviewPhoto } from "./harvester/public-review.server";
import { publicResourceUrl, requestPublicResource } from "./harvester/public-page.server";
import { allowedVogueMediaUrl } from "./harvester/contracts";
import { downloadImage } from "./harvester/download-image.server";
import { releaseUnreferencedImage, retainImage } from "./harvester/images.server";
import { knownLook, revisionKey } from "./pieces";

type Client = SupabaseClient<Database>;
type Reference = Database["public"]["Tables"]["harvester_records"]["Row"];
type FillReference = Pick<
  Reference,
  | "id"
  | "title"
  | "source_url"
  | "image_url"
  | "look_number"
  | "sequence_kind"
  | "fashion_house"
  | "designer"
  | "collection"
  | "season"
  | "attribution"
  | "asset_id"
  | "rights"
  | "raw_metadata"
>;
type ReviewPhoto = PublicReviewPhoto & { lookDocumented?: boolean };
type Angle = Pick<ReviewPhoto, "url" | "sourceUrl" | "lookNumber" | "role">;
export type GalleryReview = {
  title: string;
  fields: [string, string][];
  photos: ReviewPhoto[];
  angles?: Angle[];
  showPages?: PublicReview["showPages"];
  accessRestricted?: boolean;
};

const showColumns = {
  house: "fashion_house",
  designer: "designer",
  collection: "collection",
  season: "season",
} as const;
const pageSize = 200;
const fillColumns =
  "id,title,source_url,image_url,look_number,sequence_kind,fashion_house,designer,collection,season,attribution,asset_id,rights,raw_metadata,collection_references(reference_id)";
type FillRowWithCollection = FillReference & {
  collection_references: { reference_id: string }[] | null;
};

function inImportedCollection(row: FillRowWithCollection, key: string) {
  return !row.collection_references?.length && importedCollectionKey(row) === key;
}

export async function loadFillReferences(client: Client, userId: string, key: string) {
  const rows: FillReference[] = [];
  for (let from = 0; from <= 3000; from += pageSize) {
    const { data, error } = await client
      .from("harvester_records")
      .select(fillColumns)
      .eq("user_id", userId)
      .ilike("source_url", key + "%")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error || !data) throw new Error("Could not load this collection. Try again.");
    rows.push(...data.filter((row) => inImportedCollection(row, key)));
    if (rows.length > 3000) break;
    if (data.length < pageSize)
      return rows.sort(
        (a, b) =>
          (a.look_number ?? Number.MAX_SAFE_INTEGER) - (b.look_number ?? Number.MAX_SAFE_INTEGER),
      );
  }
  throw new Error("This collection exceeds the review limit. No changes were made.");
}

async function loadApprovedReferences(client: Client, userId: string, key: string, ids: string[]) {
  const rows = new Map<string, FillReference>();
  for (let start = 0; start < ids.length; start += 50) {
    const { data, error } = await client
      .from("harvester_records")
      .select(fillColumns)
      .eq("user_id", userId)
      .in("id", ids.slice(start, start + 50));
    if (error || !data) throw new Error("Could not reload the selected references. Try again.");
    for (const row of data) if (inImportedCollection(row, key)) rows.set(row.id, row);
  }
  return rows;
}

function canFill(row: FillReference, field: FillField) {
  if (isFirstViewField(field)) return knownLook(row)?.show === firstViewDgShow;
  if (isAngleField(field)) return row.sequence_kind === "documented" && !!row.look_number;
  if (field === "image_file")
    return (
      row.asset_id === null &&
      row.rights !== "restricted" &&
      !!row.image_url &&
      (canonicalVogueCollectionUrl(row.source_url)
        ? !!voguePhotoIdentity(row.image_url) && allowedVogueMediaUrl(row.image_url, row.source_url)
        : !!publicResourceUrl(row.image_url) && !row.image_url.includes("#"))
    );
  if (field === "attribution")
    return (
      !row.attribution.trim() || row.attribution.trim().toLowerCase() === "credit not documented"
    );
  if (field === "model") return !referenceModel(row.raw_metadata);
  if (field === "look_number")
    return row.look_number === null && row.sequence_kind !== "documented";
  const key = field === "fashion_house" ? "house" : field;
  return (
    !row[field]?.trim() &&
    jsonFields(jsonFields(row.raw_metadata)["show_review"])[key] !== "cleared"
  );
}

function stamp(row: FillReference) {
  return JSON.stringify([
    row.source_url,
    row.image_url,
    row.look_number,
    row.sequence_kind,
    row.fashion_house,
    row.designer,
    row.collection,
    row.season,
    row.attribution,
    row.asset_id,
    row.rights,
    jsonFields(row.raw_metadata)[revisionKey] ?? null,
  ]);
}

function firstViewChange(url: string, origin: "visual" | "manual"): FillChange | null {
  const photo = firstViewPhoto(url);
  if (!photo) return null;
  const field = photo.kind === "runway" ? "firstview_runway" : "firstview_detail";
  return { field, sourceUrl: photo.url, value: photo.url, origin };
}

export function addFirstViewReview(
  rows: FillReference[],
  key: string,
  proposals: FillReceipt["rows"],
) {
  if (key !== firstViewDgShow) return { rows: proposals };
  const byLook = new Map<number, FillReference[]>();
  for (const row of rows) {
    const look = knownLook(row);
    if (look?.show !== key) continue;
    byLook.set(look.number, [...(byLook.get(look.number) ?? []), row]);
  }
  const firstViewLooks = [...byLook]
    .sort(([a], [b]) => a - b)
    .map(([look, references]) => {
      const row = references[0]!;
      return { id: row.id, look, title: row.title, stamp: stamp(row) };
    });
  const opening = byLook.get(1)?.[0];
  if (!opening) return { rows: proposals, firstViewLooks };
  // Compared visually against Vogue Look 1. Photo numbers and gallery
  // positions are not runway look numbers.
  const known = new Set(
    rows.flatMap((row) => readFirstViewLinks(row.raw_metadata).map((photo) => photo.id)),
  );
  const changes = dgLookOneLinks.flatMap((url) => {
    const photo = firstViewPhoto(url);
    const change = firstViewChange(url, "visual");
    return change && photo && !known.has(photo.id) ? [change] : [];
  });
  if (!changes.length) return { rows: proposals, firstViewLooks };
  const existing = proposals.find((row) => row.id === opening.id);
  const next = existing
    ? proposals.map((row) =>
        row.id === opening.id ? { ...row, changes: [...row.changes, ...changes] } : row,
      )
    : [...proposals, { id: opening.id, title: opening.title, stamp: stamp(opening), changes }];
  return { rows: next, firstViewLooks };
}

export function addApprovedFirstViewMatches(
  receipt: FillReceipt,
  approved: Map<string, Set<FillField>>,
  matches: NonNullable<FillApproval["firstViewMatches"]>,
) {
  const looks = new Map(receipt.firstViewLooks?.map((look) => [look.look, look]));
  const rows = new Map(
    receipt.rows
      .filter((row) => approved.has(row.id))
      .map((row) => [
        row.id,
        {
          ...row,
          changes: row.changes.filter((change) => approved.get(row.id)?.has(change.field)),
        },
      ]),
  );
  const assigned = new Map<string, string>();
  for (const row of rows.values()) {
    for (const change of row.changes) {
      if (isFirstViewField(change.field) && !change.dismissed) {
        const photo = firstViewPhoto(change.value);
        if (photo) assigned.set(photo.id, row.id);
      }
    }
  }
  for (const { look, url } of matches) {
    const target = looks.get(look);
    const photo = firstViewPhoto(url);
    const change = firstViewChange(url, "manual");
    if (receipt.key !== firstViewDgShow || !target || !photo || !change)
      throw new Error("Each firstVIEW link needs a look from this collection.");
    const prior = assigned.get(photo.id);
    if (prior && prior !== target.id)
      throw new Error("One firstVIEW photo was matched to two different looks.");
    if (prior) continue;
    assigned.set(photo.id, target.id);
    const row = rows.get(target.id) ?? {
      id: target.id,
      title: target.title,
      stamp: target.stamp,
      changes: [],
    };
    row.changes.push(change);
    rows.set(row.id, row);
    const fields = approved.get(row.id) ?? new Set<FillField>();
    fields.add(change.field);
    approved.set(row.id, fields);
  }
  return { ...receipt, rows: [...rows.values()] };
}

export function proposeCollectionFill(rows: FillReference[], key: string, review: GalleryReview) {
  const show = suggestShow(review, key);
  const pages = (review.showPages ?? []).map((page) => ({
    sourceUrl: page.sourceUrl,
    show: suggestShow(page, page.sourceUrl),
  }));
  const collectionChanges: FillChange[] = Object.entries(showColumns).flatMap(([field, column]) => {
    const name = field as keyof typeof showColumns;
    const candidates = pages.filter((page) => page.show[name].value);
    const { value, origin, alternatives } = show[name].value
      ? show[name]
      : (candidates[0]?.show[name] ?? show[name]);
    if (
      !value ||
      value.length > 500 ||
      alternatives.length ||
      show[name].alternatives.length ||
      (origin !== "documented" && origin !== "title" && origin !== "url")
    )
      return [];
    // Require a single page that actually supports the suggestion, including
    // both the season and year. Do not splice claims from separate pages.
    const source = candidates.find(
      (page) => page.show[name].value === value && page.show[name].origin === origin,
    );
    if (
      pages.length &&
      (!source ||
        pages.some(
          (page) =>
            page.show[name].alternatives.length ||
            (page.show[name].value && page.show[name].value.toLowerCase() !== value.toLowerCase()),
        ))
    )
      return [];
    return [{ field: column, value, origin, sourceUrl: source?.sourceUrl ?? key }];
  });
  const vogue = !!canonicalVogueCollectionUrl(key);
  const identity = (url: string | null) =>
    vogue ? voguePhotoIdentity(url) : url && publicResourceUrl(url)?.href;
  const byImage = new Map<string, ReviewPhoto[]>();
  const existing = new Set<string>();
  const targets = new Map<number, FillReference[]>();
  const members = rows.filter((row) => importedCollectionKey(row) === key);
  for (const row of members) {
    const id = identity(row.image_url);
    if (id) existing.add(id);
    for (const link of readFillList(row.raw_metadata, "angles")) {
      const linked = identity(link.value);
      if (linked) existing.add(linked);
    }
    if (row.look_number && row.sequence_kind === "documented") {
      targets.set(row.look_number, [...(targets.get(row.look_number) ?? []), row]);
    }
  }
  for (const photo of review.photos) {
    const ids = new Set([photo.url, ...(photo.alternativeUrls ?? [])].map(identity));
    if ([...ids].some((id) => id && existing.has(id))) {
      for (const id of ids) if (id) existing.add(id);
    }
    for (const id of ids) {
      if (!id) continue;
      const entries = byImage.get(id) ?? [];
      if (
        !entries.some(
          (p) =>
            p.lookNumber === photo.lookNumber &&
            p.lookDocumented === photo.lookDocumented &&
            p.credit === photo.credit &&
            p.model === photo.model &&
            p.role === photo.role &&
            p.url === photo.url,
        )
      )
        entries.push(photo);
      byImage.set(id, entries);
    }
  }
  const extras = new Map<string, FillChange[]>();
  const warnings: string[] = [];
  for (const angle of review.angles ?? review.photos) {
    const id = identity(angle.url);
    if (!id || !angle.role || !angle.lookNumber || existing.has(id)) continue;
    const evidence = byImage.get(id);
    const eligible = targets.get(angle.lookNumber);
    if (
      eligible?.length !== 1 ||
      evidence?.length !== 1 ||
      evidence[0]!.lookDocumented === false ||
      evidence[0]!.lookNumber !== angle.lookNumber ||
      evidence[0]!.url !== angle.url ||
      evidence[0]!.sourceUrl !== angle.sourceUrl
    )
      continue;
    const target = eligible[0]!;
    const links = extras.get(target.id) ?? [];
    if (links.length >= 100) {
      if (!warnings.length)
        warnings.push("Only the first 100 additional links per look were included.");
      continue;
    }
    links.push({
      field: angle.role === "detail" ? "detail_link" : "angle_link",
      value: angle.url,
      sourceUrl: angle.sourceUrl,
      origin: "documented",
    });
    extras.set(target.id, links);
    existing.add(id);
  }
  let matchedPhotos = 0;
  const unmatched: { id: string; title: string; reason: string }[] = [];
  const proposals = members.flatMap((row) => {
    const changes = collectionChanges.filter(
      (change) =>
        canFill(row, change.field) &&
        (change.field !== "collection" ||
          change.origin === "documented" ||
          matchesShowLabel(
            change.value,
            row.fashion_house || show.house.value,
            row.season || show.season.value,
          )),
    );
    const matches = byImage.get(identity(row.image_url) ?? "") ?? [];
    const photo = matches.length === 1 ? matches[0] : undefined;
    const verified =
      photo &&
      (photo.lookDocumented === false ||
        photo.lookNumber === null ||
        row.look_number === null ||
        row.look_number === photo.lookNumber);
    if (verified && photo) {
      matchedPhotos++;
      const look =
        photo.lookNumber && photo.lookDocumented !== false ? String(photo.lookNumber) : null;
      const photoFields = [
        ["attribution", photo.credit],
        ["model", photo.model],
        ["look_number", look],
      ] as const;
      for (const [field, value] of photoFields) {
        if (
          value &&
          !/^(?:unknown|n\s*\/?\s*a|not (?:known|available|documented)|credit not documented|[-–—]+)$/i.test(
            value,
          ) &&
          canFill(row, field)
        )
          changes.push({ field, value, sourceUrl: photo.sourceUrl, origin: "documented" });
      }
    } else {
      unmatched.push({
        id: row.id,
        title: row.title,
        reason: !matches.length
          ? review.accessRestricted
            ? "The source limited access. This photo could not be checked."
            : "No matching photo found."
          : matches.length > 1
            ? "Conflicting photo labels."
            : "The look number disagrees.",
      });
    }
    if (
      row.image_url &&
      canFill(row, "image_file") &&
      (verified || (vogue && !review.accessRestricted))
    ) {
      changes.push({
        field: "image_file",
        value: row.image_url,
        sourceUrl: row.image_url,
        origin: "documented",
      });
    }
    changes.push(...(extras.get(row.id) ?? []));
    return changes.length ? [{ id: row.id, title: row.title, stamp: stamp(row), changes }] : [];
  });
  return { rows: proposals, matchedPhotos, unmatched, warnings };
}

// Only unambiguous photos already matched to this owner's saved show can
// enter pass two. A previous visit only affects the order of the checks.
export function pendingSavedSlides(
  rows: FillReference[], key: string, review: GalleryReview, unmatched: { id: string }[],
) {
  const excluded = new Set(unmatched.map(row => row.id));
  const eligible = new Map<string, FillReference>();
  const visited = new Set<string>();
  for (const row of rows) {
    if (excluded.has(row.id) || importedCollectionKey(row) !== key) continue;
    const id = voguePhotoIdentity(row.image_url);
    if (!id || ![canFill(row, "look_number"), canFill(row, "attribution"), canFill(row, "model")].some(Boolean))
      continue;
    const extraction = jsonFields(jsonFields(row.raw_metadata)["extraction"]);
    if (validSlideSource(extraction["slideSource"], key) ||
        reviewedFillChanges(row.raw_metadata).some(change => validSlideSource(change.sourceUrl, key)))
      visited.add(id);
    eligible.set(id, row);
  }
  const grid = new Map(review.photos.map(photo => [voguePhotoIdentity(photo.url), photo]));
  return slideTargets(key, review.photos).flatMap(target => {
    const row = eligible.get(target.id);
    const photo = grid.get(target.id);
    if (!row || !photo) return [];
    const lookNumber = target.lookNumber ?? (row.sequence_kind === "documented" ? row.look_number : null);
    if ((!canFill(row, "look_number") || lookNumber) &&
        (!canFill(row, "attribution") || photo.credit) &&
        (!canFill(row, "model") || photo.model)) return [];
    return [{ ...target, lookNumber }];
  }).sort((a, b) => Number(visited.has(a.id)) - Number(visited.has(b.id)));
}

// Only append new photo-level suggestions. Existing suggestions, dismissals,
// revision stamps and approvals always retain their original values.
export function addSlideSuggestions(rows: FillReference[], receipt: FillReceipt, labels: SlideLabel[]) {
  const byId = new Map(labels.map(label => [label.id, label]));
  const members = rows.filter(row => byId.has(voguePhotoIdentity(row.image_url) ?? ""));
  const photos = members.map(row => {
    const label = byId.get(voguePhotoIdentity(row.image_url)!)!;
    return { ...label, url: row.image_url! };
  });
  const proposals = proposeCollectionFill(members, receipt.key, { title: "", fields: [], photos });
  const merged = new Map(receipt.rows.map(row => [row.id, row]));
  for (const proposal of rememberReview(members, proposals.rows)) {
    const previous = merged.get(proposal.id);
    if (previous && previous.stamp !== proposal.stamp) continue;
    const fresh = proposal.changes.filter(change =>
      ["model", "attribution", "look_number"].includes(change.field) &&
      !previous?.changes.some(old => old.field === change.field));
    if (fresh.length) merged.set(proposal.id, {
      ...(previous ?? proposal), changes: [...(previous?.changes ?? []), ...fresh],
    });
  }
  return {
    ...receipt,
    pendingSlides: receipt.pendingSlides?.filter(target => !byId.has(target.id)) ?? [],
    rows: [...merged.values()],
  };
}

function sameSuggestion(a: FillChange, b: FillChange) {
  return (
    a.field === b.field &&
    a.value === b.value &&
    a.sourceUrl === b.sourceUrl &&
    a.origin === b.origin
  );
}

export function rememberReview(rows: FillReference[], proposals: FillReceipt["rows"]) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return proposals.map((proposal) => {
    const row = byId.get(proposal.id)!;
    const hidden = readFillList(row.raw_metadata, "dismissed");
    return {
      ...proposal,
      look: row.sequence_kind === "documented" ? row.look_number : null,
      changes: proposal.changes.map((change) =>
        hidden.some((entry) => sameSuggestion(entry, change))
          ? { ...change, dismissed: true }
          : change,
      ),
    };
  });
}

export function prepareFillWrite(
  row: FillReference,
  proposal: FillReceipt["rows"][number],
  approved: ReadonlySet<FillField>,
) {
  if (stamp(row) !== proposal.stamp) return null;
  const raw = { ...jsonFields(row.raw_metadata) } as Record<string, Json | undefined>;
  const revision = raw[revisionKey];
  if (
    revision !== undefined &&
    (typeof revision !== "string" || !/^[a-f0-9-]{36}$/i.test(revision))
  )
    return null;
  const evidence = { ...jsonFields(raw[fillEvidenceKey]) } as Record<string, Json | undefined>;
  const update: Database["public"]["Tables"]["harvester_records"]["Update"] = {};
  const linkedIds = new Set(readFirstViewLinks(raw).map((link) => link.id));
  const priorLinks = raw[firstViewLinksKey];
  const angles = readFillList(raw, "angles");
  let hidden = readFillList(raw, "dismissed");
  let dismissed = 0,
    angleCount = 0;
  const addedLinks: FirstViewLink[] = [];
  let photo: FillChange | undefined;
  let count = 0;
  for (const change of proposal.changes) {
    if (!approved.has(change.field) || !canFill(row, change.field)) continue;
    const { field, value, sourceUrl, origin } = change;
    if (change.dismissed) {
      if (!hidden.some((entry) => sameSuggestion(entry, change))) {
        hidden.push({ field, value, sourceUrl, origin });
        dismissed++;
      }
      continue;
    }
    if (field !== "image_file") hidden = hidden.filter((entry) => !sameSuggestion(entry, change));
    if (isAngleField(field)) {
      if (origin === "documented" && !angles.some((entry) => entry.value === value)) {
        angles.push({ field, value, sourceUrl, origin });
        angleCount++;
      }
      continue;
    }
    if (isFirstViewField(field)) {
      const firstView = firstViewPhoto(value);
      if (
        firstView &&
        field === `firstview_${firstView.kind}` &&
        value === sourceUrl &&
        !linkedIds.has(firstView.id) &&
        (priorLinks === undefined || Array.isArray(priorLinks)) &&
        (origin === "visual" || origin === "manual")
      ) {
        linkedIds.add(firstView.id);
        addedLinks.push({ url: firstView.url, match: origin });
      }
      continue;
    }
    if (field === "image_file") {
      if (value === row.image_url && sourceUrl === value) photo = change;
      continue;
    }
    if (field === "look_number") {
      update.look_number = Number(value);
      update.sequence_kind = "documented";
    } else if (field !== "model") {
      update[field] = value;
    }
    evidence[field] = { value, sourceUrl, origin };
    count++;
  }
  if (!count && !photo && !addedLinks.length && !dismissed && !angleCount) return null;
  if (angleCount) evidence["angles"] = angles;
  if (dismissed || evidence["dismissed"]) evidence["dismissed"] = hidden;
  if (addedLinks.length)
    raw[firstViewLinksKey] = [...(Array.isArray(priorLinks) ? priorLinks : []), ...addedLinks];
  update.raw_metadata = { ...raw, [fillEvidenceKey]: evidence, [revisionKey]: crypto.randomUUID() };
  return {
    update,
    revision,
    count,
    photo,
    evidence,
    hidden,
    dismissed,
    angleCount,
    linkCount: addedLinks.length,
  };
}

const photoStops: Readonly<Record<string, string>> = {
  ACCESS_UNAUTHORIZED: "The site asked for sign-in. Photo saving stopped.",
  ACCESS_FORBIDDEN: "The site refused access to a photo. Photo saving stopped.",
  RATE_LIMITED: "The site asked us to slow down. Photo saving stopped for now.",
  TIMEOUT: "An image timed out. Photo saving stopped for now.",
  NETWORK_ERROR: "The connection to the site failed. Photo saving stopped for now.",
  UNEXPECTED_STATUS: "The site returned an error. Photo saving stopped for now.",
};

export async function applyCollectionFill(
  client: Client,
  userId: string,
  receipt: FillReceipt,
  approved: Map<string, Set<FillField>>,
) {
  const selected = receipt.rows.filter((row) => approved.has(row.id));
  const hasFirstView = selected.some((row) =>
    row.changes.some(
      (change) => isFirstViewField(change.field) && approved.get(row.id)?.has(change.field),
    ),
  );
  const rows = hasFirstView
    ? new Map((await loadFillReferences(client, userId, receipt.key)).map((row) => [row.id, row]))
    : await loadApprovedReferences(
        client,
        userId,
        receipt.key,
        selected.map((row) => row.id),
      );
  if (hasFirstView) {
    const matches = new Map<string, Set<number | null>>();
    for (const row of rows.values()) {
      for (const { id } of readFirstViewLinks(row.raw_metadata)) {
        const looks = matches.get(id) ?? new Set();
        looks.add(knownLook(row)?.number ?? null);
        matches.set(id, looks);
      }
    }
    for (const proposal of selected) {
      const row = rows.get(proposal.id);
      if (!row) continue;
      const current = knownLook(row)?.number ?? null;
      for (const { field, value } of proposal.changes) {
        if (!isFirstViewField(field) || !approved.get(row.id)?.has(field)) continue;
        const photo = firstViewPhoto(value);
        if (photo && [...(matches.get(photo.id) ?? [])].some((look) => look !== current)) {
          throw new Error(
            "A firstVIEW photo is already linked to a different look in this collection.",
          );
        }
      }
    }
  }
  const requestedPhotos = selected.filter(
    (row) =>
      approved.get(row.id)?.has("image_file") &&
      row.changes.some((change) => change.field === "image_file" && !change.dismissed),
  ).length;
  let savedAngleLinks = 0,
    dismissed = 0;
  const issues: Array<{ id: string; title: string; kind: "failed" | "skipped"; reason: string }> =
    [];
  let savedReferences = 0,
    savedFields = 0,
    savedPhotos = 0,
    savedFirstViewLinks = 0,
    skippedReferences = 0;
  let photoStop: string | null = null;
  let cleanupUnconfirmed = false;
  const apply = async (proposal: FillReceipt["rows"][number]) => {
    const row = rows.get(proposal.id);
    const write = row && prepareFillWrite(row, proposal, approved.get(proposal.id)!);
    const issue = (kind: "failed" | "skipped", reason: string) =>
      issues.push({ id: proposal.id, title: proposal.title, kind, reason });
    if (!row || !write) {
      issue("skipped", "This record changed or is no longer available. Scan again.");
      skippedReferences++;
      return;
    }

    let kept: Awaited<ReturnType<typeof retainImage>> | undefined;
    if (write.photo && photoStop) issue("skipped", "Photo requests stopped earlier.");
    if (write.photo && !photoStop) {
      const { value, sourceUrl, origin } = write.photo;
      try {
        const image = canonicalVogueCollectionUrl(row.source_url)
          ? await downloadImage(value, { allowedHosts: ["assets.vogue.com"] })
          : await downloadImage(
              value,
              { allowedHosts: [publicResourceUrl(value)!.hostname] },
              (target, init) => requestPublicResource(String(target), init ?? {}),
            );
        if (image.ok) {
          kept = await retainImage(client, userId, value, image);
          write.update.asset_id = kept.id;
          write.evidence["image_file"] = { value, sourceUrl, origin };
          if (write.hidden.length)
            write.evidence["dismissed"] = write.hidden.filter(
              (entry) => !sameSuggestion(entry, write.photo!),
            );
        } else {
          photoStop = photoStops[image.code] ?? null;
          issue("failed", photoStop ?? image.message ?? "The image could not be saved.");
        }
      } catch {
        photoStop = "Private storage could not confirm the photo. Photo saving stopped for now.";
        issue("failed", photoStop);
      }
    }
    if (!write.count && !write.linkCount && !write.angleCount && !write.dismissed && !kept) {
      skippedReferences++;
      return;
    }

    let stale = false;
    try {
      const query = client
        .from("harvester_records")
        .update(write.update)
        .eq("id", row.id)
        .eq("user_id", userId)
        .eq("source_url", row.source_url)
        .eq("sequence_kind", row.sequence_kind)
        .eq("attribution", row.attribution)
        .eq("rights", row.rights);
      for (const field of [
        "asset_id",
        "image_url",
        "look_number",
        "fashion_house",
        "designer",
        "collection",
        "season",
      ] as const) {
        const original = row[field];
        if (original === null) query.is(field, null);
        else query.eq(field, original);
      }
      const version = "raw_metadata->>" + revisionKey;
      if (write.revision === undefined) query.is(version, null);
      else query.eq(version, write.revision);
      const { data, error } = await query.select("id").maybeSingle();
      if (data && !error) {
        savedReferences++;
        savedFields += write.count;
        savedFirstViewLinks += write.linkCount;
        savedAngleLinks += write.angleCount;
        dismissed += write.dismissed;
        if (kept) savedPhotos++;
        return;
      }
      stale = !error;
    } catch {
      /* Report the unconfirmed write and check any new asset below. */
    }

    issue(
      stale ? "skipped" : "failed",
      stale ? "This record changed during save." : "The database did not confirm this save.",
    );
    skippedReferences++;
    if (kept && !kept.duplicate) {
      try {
        const cleanup = await releaseUnreferencedImage(client, userId, kept.id);
        if (cleanup.status === "unconfirmed") cleanupUnconfirmed = true;
      } catch {
        cleanupUnconfirmed = true;
      }
    }
  };

  if (requestedPhotos) {
    for (const proposal of selected) await apply(proposal);
  } else {
    for (let start = 0; start < selected.length; start += 10)
      await Promise.all(selected.slice(start, start + 10).map(apply));
  }
  return {
    savedReferences,
    savedFields,
    savedPhotos,
    savedFirstViewLinks,
    savedAngleLinks,
    dismissed,
    issues,
    skippedReferences,
    skippedPhotos: requestedPhotos - savedPhotos,
    photoStop,
    cleanupUnconfirmed,
  };
}
