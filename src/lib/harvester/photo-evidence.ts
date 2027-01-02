// Both the import preview and a later rescan use only labels scoped to one image.
export function singleLabel(values: Array<string | null | undefined>) {
  const unique = new Set(
    values.map((v) => v?.trim().replace(/\s+/g, " ")).filter((v): v is string => !!v),
  );
  const [value] = unique;
  return unique.size === 1 &&
    value &&
    value.length <= 500 &&
    !/[<>]/.test(value) &&
    !/^(?:unknown|n\s*\/?\s*a|not (?:known|available|documented)|credit not documented|[-–—]+)$/i.test(
      value,
    )
    ? value
    : null;
}

export function photoEvidence(
  attributes: (...keys: string[]) => Array<string | null>,
  captionText: string[],
) {
  const captions = captionText.flatMap((s) => s.split(/[\n|;·]/).map((line) => line.trim()));
  const labels = (pattern: RegExp) => captions.map((line) => line.match(pattern)?.[1]);
  const look = singleLabel([
    ...attributes("data-look-number", "data-look"),
    ...labels(/^look\s*[:#]?\s*(\d+)$/i),
  ]);
  const credit = singleLabel([
    ...attributes("data-credit", "data-photographer"),
    ...labels(/^(?:photo(?:grapher|graphy)?|credit)\s*:\s*(.+)$/i),
  ]);
  const model = singleLabel([
    ...attributes("data-model", "data-model-name"),
    ...labels(/^models?\s*:\s*(.+)$/i),
  ]);
  const context = attributes("data-role", "data-angle", "data-view", "class")
    .join(" ")
    .replace(/[_-]/g, " ");
  const angle = singleLabel(attributes("data-angle", "data-view"));
  const role = /\b(detail|close ?up)\b/i.test(context)
    ? ("detail" as const)
    : /\b(runway|catwalk)\b/i.test(context) || /^(front|side|back|rear|profile)$/i.test(angle ?? "")
      ? ("runway" as const)
      : undefined;
  return {
    credit,
    model,
    lookNumber: look && /^\d{1,6}$/.test(look) && +look > 0 && +look <= 100000 ? +look : null,
    ...(role ? { role } : {}),
  };
}
