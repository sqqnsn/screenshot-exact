import { jsonFields, referenceModel } from "../collection-fill";
import { canonicalVogueCollectionUrl } from "../imported-collection-utils";
import { singleLabel } from "./photo-evidence";
import { validSlideSource } from "./slide-source";

type Photo = {
  lookNumber: number | null;
  credit: string | null;
  model?: string | null;
  slideSource?: string | null;
};
type SavedPhoto = {
  source_url: string;
  asset_id: string | null;
  designer: string | null;
  attribution: string;
  sequence_kind: string;
  look_number: number | null;
  raw_metadata: unknown;
};

export function sourceSlide(row: { source_url: string; raw_metadata: unknown }) {
  const raw = jsonFields(row.raw_metadata);
  return validSlideSource(jsonFields(raw["extraction"])["slideSource"], row.source_url);
}

export function extractionReport(
  photos: Photo[],
  url: string,
  stops: unknown[],
  designers: number,
  files: number | null = null,
) {
  const numbers = photos.flatMap((p) => (p.lookNumber ? [p.lookNumber] : []));
  return {
    total: photos.length,
    files,
    numbered: numbers.length,
    looks: new Set(numbers).size,
    credits: photos.filter((p) => singleLabel([p.credit])).length,
    models: photos.filter((p) => singleLabel([p.model])).length,
    designers,
    vogue: !!canonicalVogueCollectionUrl(url),
    checked: photos.filter((p) => p.slideSource).length,
    restricted: stops.includes("access-restricted"),
    incomplete: stops.some(
      (stop) => !!stop && stop !== "gallery-complete" && stop !== "labels-incomplete",
    ),
  };
}

export function savedExtractionReport(rows: SavedPhoto[], url: string) {
  return extractionReport(
    rows.map((row) => ({
      lookNumber: row.sequence_kind === "documented" ? row.look_number : null,
      credit: row.attribution,
      model: referenceModel(row.raw_metadata),
      slideSource: sourceSlide(row),
    })),
    url,
    rows.map((row) => jsonFields(row.raw_metadata)["gallery_stop"]),
    rows.filter((row) => singleLabel([row.designer])).length,
    rows.filter((row) => row.asset_id).length,
  );
}

export type ExtractionReportData = ReturnType<typeof extractionReport>;
