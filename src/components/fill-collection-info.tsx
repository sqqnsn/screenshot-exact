import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import {
  fillLabels,
  fillSaveBatches,
  isFirstViewField,
  isAngleField,
  type FillChange,
  type FillApproval,
} from "@/lib/collection-fill";
import { firstViewAlbums, firstViewMatchLimit, parseFirstViewMatches } from "@/lib/firstview-links";
import { scanVogueCollectionGaps, saveVogueCollectionGaps } from "@/lib/vogue-gallery.functions";
import { SlideProgress } from "./vogue-slide-pass";
import { useVogueSlides } from "./use-vogue-slides";
import "./research-review.css";

const categories = ["All", "Show", "Credits", "Models", "Looks", "Photos", "Links"] as const;
const category = (change: FillChange) =>
  change.field === "image_file"
    ? "Photos"
    : isFirstViewField(change.field) || isAngleField(change.field)
      ? "Links"
      : change.field === "attribution"
        ? "Credits"
        : change.field === "model"
          ? "Models"
          : change.field === "look_number"
            ? "Looks"
            : "Show";
const isDetail = (change: FillChange) => !["Photos", "Links"].includes(category(change));
const choiceKey = (id: string, change: FillChange) =>
  [id, change.field, isAngleField(change.field) ? change.value : ""].join(":");

export function FillCollectionInfo({
  collectionKey,
  userId,
  disabled,
}: {
  collectionKey: string;
  userId: string;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(new Set<string>());
  const [hide, setHide] = useState(new Set<string>());
  const [showHidden, setShowHidden] = useState(false);
  const [lookFilter, setLookFilter] = useState("");
  const [limit, setLimit] = useState(50);
  const [filter, setFilter] = useState<(typeof categories)[number]>("All");
  const [pastedLinks, setPastedLinks] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const client = useQueryClient();
  const scan = useMutation({ mutationFn: useServerFn(scanVogueCollectionGaps) });
  const slides = useVogueSlides();
  const saveBatch = useServerFn(saveVogueCollectionGaps);
  const save = useMutation({
    mutationFn: async ({ approved, firstViewMatches, ...receipt }: FillApproval) => {
      const batches = fillSaveBatches(approved);
      const summary = {
        savedReferences: 0,
        savedFields: 0,
        savedPhotos: 0,
        savedFirstViewLinks: 0,
        skippedReferences: 0,
        savedAngleLinks: 0,
        dismissed: 0,
        issues: [] as Array<{ title: string; kind: string; reason: string }>,
        skippedPhotos: 0,
        photoStop: null as string | null,
        cleanupUnconfirmed: false,
        interrupted: false,
      };
      const targetIds = new Map(
        receipt.receipt.firstViewLooks?.map((target) => [target.look, target.id]),
      );
      const batchIds = new Set(approved.map((item) => item.id));
      const total = new Set([
        ...batchIds,
        ...(firstViewMatches ?? []).map((match) => targetIds.get(match.look)),
      ]).size;
      let done = 0;
      setProgress({ done, total });
      for (const [index, batch] of batches.entries()) {
        const choices = summary.photoStop
          ? batch.filter((item) => item.field !== "image_file" || item.dismiss)
          : batch;
        const batchReferences = new Set(batch.map((item) => item.id));
        const links = firstViewMatches?.filter((match) => {
          const id = targetIds.get(match.look);
          return (
            id && (batchReferences.has(id) || (!batchIds.has(id) && index === batches.length - 1))
          );
        });
        summary.skippedPhotos += batch.length - choices.length;
        if (summary.photoStop)
          for (const item of batch) {
            if (item.field === "image_file" && !item.dismiss)
              summary.issues.push({
                kind: "skipped",
                title: receipt.receipt.rows.find((row) => row.id === item.id)?.title ?? "Photo",
                reason: "Photo requests stopped earlier.",
              });
          }
        const remaining = new Set(choices.map((item) => item.id));
        for (const match of links ?? []) remaining.add(targetIds.get(match.look)!);
        summary.skippedReferences += [...batchReferences].filter((id) => !remaining.has(id)).length;
        if (choices.length || links?.length) {
          try {
            const result = await saveBatch({
              data: {
                ...receipt,
                approved: choices,
                ...(links?.length ? { firstViewMatches: links } : {}),
              },
            });
            summary.savedReferences += result.savedReferences;
            summary.savedAngleLinks += result.savedAngleLinks ?? 0;
            summary.dismissed += result.dismissed ?? 0;
            summary.issues.push(...(result.issues ?? []));
            summary.savedFields += result.savedFields;
            summary.savedPhotos += result.savedPhotos;
            summary.savedFirstViewLinks += result.savedFirstViewLinks ?? 0;
            summary.skippedReferences += result.skippedReferences;
            summary.skippedPhotos += result.skippedPhotos;
            summary.photoStop ||= result.photoStop;
            summary.cleanupUnconfirmed ||= result.cleanupUnconfirmed;
          } catch (error) {
            if (index === 0) throw error;
            summary.interrupted = true;
            summary.issues.push({
              kind: "failed",
              title: "Save interrupted",
              reason: total - done + " references still need checking.",
            });
            break;
          }
        }
        done += new Set([
          ...batchReferences,
          ...(links ?? []).map((match) => targetIds.get(match.look)),
        ]).size;
        setProgress({ done, total });
      }
      return summary;
    },
    onSuccess: () => {
      slides.reset();
      setChecked(new Set());
      setPastedLinks("");
    },
    onSettled: () => {
      for (const key of [
        "imported-collection",
        "imported-collections",
        "archive-activity",
        "harvester",
      ]) {
        void client.invalidateQueries({ queryKey: [key, userId] });
      }
    },
  });
  const result = scan.data?.ok ? { ...scan.data, ...slides.signed } : null;
  const groups =
    result?.receipt.rows.map((row) => ({
      ...row,
      fields: row.changes.map((change) => ({
        id: row.id,
        change,
        key: choiceKey(row.id, change),
      })),
    })) ?? [];
  const fields = groups.flatMap((group) => group.fields);
  const approved = fields.flatMap(({ id, change, key }) =>
    checked.has(key) || hide.has(key)
      ? [
          {
            id,
            field: change.field,
            ...(isAngleField(change.field) ? { value: change.value } : {}),
            ...(hide.has(key) ? { dismiss: true } : {}),
          },
        ]
      : [],
  );
  const hidden = fields.filter((item) => item.change.dismissed).length;
  const byLook = groups
    .filter((group) => !lookFilter || group.look === Number(lookFilter))
    .map((group) => ({
      ...group,
      fields: group.fields.filter((item) => !item.change.dismissed || showHidden),
    }));
  const visible = byLook.flatMap((group) => group.fields);
  const filtered = byLook
    .map((group) => ({
      ...group,
      fields: group.fields.filter((item) => filter === "All" || category(item.change) === filter),
    }))
    .filter((group) => group.fields.length);
  const details = filtered
    .flatMap((group) => group.fields)
    .filter((item) => isDetail(item.change) && !hide.has(item.key) && !item.change.dismissed);
  const allDetails = details.length > 0 && details.every((item) => checked.has(item.key));
  const toggle = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };
  const firstViewLooks = result?.receipt.firstViewLooks ?? [];
  const pasted = parseFirstViewMatches(
    pastedLinks,
    new Set(firstViewLooks.map((look) => look.look)),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (save.isPending) return;
        setOpen(next);
        if (!next) {
          slides.pause();
          // Detach the mutation's onSuccess if the grid is still loading.
          if (scan.isPending) scan.reset();
          return;
        }
        if (slides.pass?.stop && slides.signed?.receipt.key === collectionKey &&
            slides.signed.receipt.expiresAt > Date.now()) {
          slides.resume();
          return;
        }
        if (next && !scan.isPending) {
          slides.reset();
          setChecked(new Set());
          setHide(new Set());
          setShowHidden(false);
          setFilter("All");
          setLookFilter("");
          setLimit(50);
          setPastedLinks("");
          save.reset();
          scan.mutate({ data: { key: collectionKey } }, {
            onSuccess: response => {
              if (!response.ok || !response.receipt.pendingSlides?.length) return;
              const { receipt, signature } = response;
              slides.start(receipt.key, response.receipt.pendingSlides, { receipt, signature });
            },
          });
        }
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="secondary-button" disabled={disabled || scan.isPending}>
          Fill missing info
        </button>
      </DialogTrigger>
      <DialogContent className="research-review">
        <DialogTitle>Fill missing info</DialogTitle>
        <DialogDescription>
          Check the whole collection. Only the changes you choose will be saved.
        </DialogDescription>
        {scan.isPending && (
          <p role="status">Checking the gallery and matching photos to your saved references.</p>
        )}
        {scan.isError && (
          <p role="alert">The scan could not finish. Close this window and try again.</p>
        )}
        {scan.data?.ok === false && <p role="alert">{scan.data.message}</p>}
        {result && !save.isSuccess && !scan.isPending && (
          <>
            <p className="review-note">
              {result.sourceLabel === "Vogue"
                ? "Found " + result.photosFound + " public photos on Vogue"
                : "Checked " +
                  result.photosChecked +
                  " of " +
                  result.photosFound +
                  " photos found on " +
                  result.sourceLabel}
              {result.pagesChecked
                ? " across " +
                  result.pagesChecked +
                  (result.pagesChecked === 1 ? " page" : " pages")
                : ""}
              . Matched {result.matchedPhotos} of {result.count} saved references to a photo.
            </p>
            <SlideProgress pass={slides.pass} />
            {result.incomplete && (
              <p role="status">The scan is incomplete. You can review the details it found.</p>
            )}
            {result.warnings.length > 0 && (
              <ul className="review-note">
                {result.warnings.map((warning, i) => (
                  <li key={i}>{warning}</li>
                ))}
              </ul>
            )}
            {!!result.unmatched?.length && (
              <details className="review-note">
                <summary>{result.unmatched.length} without a verified photo match</summary>
                <ul>
                  {result.unmatched.map((row) => (
                    <li key={row.id}>
                      {row.title} · {row.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {fields.length === 0 && !firstViewLooks.length ? (
              !slides.running && <p>No new suggestions from this scan.</p>
            ) : (
              <>
                {fields.length > 0 && (
                  <>
                    <div className="fill-categories" role="group" aria-label="Filter suggestions">
                      {categories.map((name) => (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={filter === name}
                          onClick={() => {
                            setFilter(name);
                            setLimit(50);
                          }}
                        >
                          {name}{" "}
                          {name === "All"
                            ? visible.length
                            : visible.filter((item) => category(item.change) === name).length}
                        </button>
                      ))}
                    </div>
                    <div className="fill-options">
                      {groups.some((group) => group.look) && (
                        <label>
                          Filter by look
                          <input
                            type="number"
                            min="1"
                            placeholder="All"
                            value={lookFilter}
                            onChange={(event) => {
                              setLookFilter(event.target.value);
                              setLimit(50);
                            }}
                          />
                        </label>
                      )}
                      {hidden > 0 && (
                        <label className="harvester-check">
                          <input
                            type="checkbox"
                            checked={showHidden}
                            onChange={(event) => setShowHidden(event.target.checked)}
                          />
                          Show dismissed ({hidden})
                        </label>
                      )}
                      {details.length > 0 && (
                        <label className="harvester-check">
                          <input
                            type="checkbox"
                            checked={allDetails}
                            disabled={save.isPending}
                            onChange={() => {
                              const next = new Set(checked);
                              for (const item of details) {
                                if (allDetails) next.delete(item.key);
                                else next.add(item.key);
                              }
                              setChecked(next);
                            }}
                          />
                          Select {details.length} {details.length === 1 ? "detail" : "details"} in
                          this filter
                        </label>
                      )}
                    </div>
                    {visible.some((item) => item.change.field === "image_file") &&
                      (filter === "All" || filter === "Photos") && (
                        <p className="review-note">
                          Only choose photos you have permission to save privately.
                        </p>
                      )}
                    <div className="fill-review-list">
                      {filtered.slice(0, limit).map((row) => {
                        const items = row.fields;
                        return (
                          <fieldset key={row.id} className="fill-review-row">
                            <legend>
                              {row.title || (row.look ? "Look " + row.look : "Saved reference")}
                            </legend>
                            {items.map(({ change, key }, index) => {
                              const angle = isAngleField(change.field);
                              const label =
                                fillLabels[change.field] +
                                (angle
                                  ? " " +
                                    items
                                      .slice(0, index + 1)
                                      .filter((item) => item.change.field === change.field).length
                                  : "");
                              return (
                                <div className="fill-review-field" key={key}>
                                  <label className="harvester-check">
                                    <input
                                      type="checkbox"
                                      checked={checked.has(key)}
                                      disabled={save.isPending || hide.has(key)}
                                      onChange={() => setChecked(toggle(checked, key))}
                                    />
                                    <span>
                                      <strong>{label}</strong>
                                      {isDetail(change) && " " + change.value}
                                    </span>
                                  </label>
                                  <div className="fill-evidence">
                                    {angle && (
                                      <a
                                        className="harvester-link"
                                        href={change.value}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Open photo
                                      </a>
                                    )}
                                    <a
                                      className="harvester-link"
                                      href={change.sourceUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      {isFirstViewField(change.field)
                                        ? "Matched by outfit · open photo"
                                        : change.field === "image_file"
                                          ? "View original photo"
                                          : change.origin === "documented"
                                            ? "Source"
                                            : change.origin === "title"
                                              ? "From page title"
                                              : "From URL"}
                                    </a>
                                    {change.dismissed ? (
                                      <small>Previously dismissed</small>
                                    ) : (
                                      <button
                                        type="button"
                                        className="harvester-link"
                                        disabled={save.isPending}
                                        aria-label={
                                          (hide.has(key) ? "Undo dismissal " : "Dismiss ") +
                                          label +
                                          " for " +
                                          row.title
                                        }
                                        onClick={() => {
                                          if (checked.has(key)) setChecked(toggle(checked, key));
                                          setHide(toggle(hide, key));
                                        }}
                                      >
                                        {hide.has(key) ? "Undo dismissal" : "Dismiss"}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </fieldset>
                        );
                      })}
                      {filtered.length > limit && (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => setLimit(limit + 50)}
                        >
                          Show more ({filtered.length - limit} left)
                        </button>
                      )}
                      {filtered.length === 0 && (
                        <p className="review-note">No suggestions to show here.</p>
                      )}
                    </div>
                    <p className="review-note" aria-live="polite">
                      {checked.size} selected · {hide.size} to dismiss. Dismissed suggestions stay
                      hidden after saving. Unchecked items stay undecided.
                    </p>
                  </>
                )}
                {firstViewLooks.length > 0 && (
                  <details>
                    <summary>Match more firstVIEW photos</summary>
                    <p className="review-note">
                      Open a photo in firstVIEW. On each line, type the saved look number, a space,
                      then paste the photo page link.
                    </p>
                    <div className="harvester-actions">
                      {firstViewAlbums.map((album) => (
                        <a
                          key={album.id}
                          href={`https://www.firstview.com/collection_images.php?id=${album.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="harvester-link"
                        >
                          {album.label}
                        </a>
                      ))}
                    </div>
                    <label className="archive-form">
                      Look numbers and firstVIEW links
                      <textarea
                        rows={4}
                        maxLength={firstViewMatchLimit * 532}
                        value={pastedLinks}
                        disabled={save.isPending}
                        onChange={(event) => setPastedLinks(event.target.value)}
                      />
                    </label>
                    {pasted.badLines.length > 0 && (
                      <p role="alert">
                        Check line{pasted.badLines.length === 1 ? "" : "s"}{" "}
                        {pasted.badLines.join(", ")}. Use a photo page link and a saved look number.
                      </p>
                    )}
                    {pasted.matches.length > 0 && (
                      <p className="review-note">
                        {pasted.matches.length} firstVIEW links ready to save.
                      </p>
                    )}
                  </details>
                )}
                <button
                  type="button"
                  className="primary-button"
                  disabled={
                    (!approved.length && !pasted.matches.length) ||
                    !!pasted.badLines.length ||
                    save.isPending
                  }
                  onClick={() => {
                    slides.pause();
                    save.mutate({
                      receipt: result.receipt,
                      signature: result.signature,
                      approved,
                      ...(pasted.matches.length ? { firstViewMatches: pasted.matches } : {}),
                    });
                  }}
                >
                  {save.isPending ? "Saving…" : "Save selected"}
                </button>
                {save.isPending && progress.total > 1 && (
                  <p role="status" className="review-note">
                    Finished {progress.done} of {progress.total} selected references.
                  </p>
                )}
              </>
            )}
          </>
        )}
        {save.isError && (
          <p role="alert">
            {save.error instanceof Error ? save.error.message : "Could not save this review."}
          </p>
        )}
        {save.data && (
          <div role="status">
            {(save.data.savedFields > 0 ||
              save.data.savedPhotos > 0 ||
              (!save.data.savedFirstViewLinks &&
                !save.data.savedAngleLinks &&
                !save.data.dismissed)) && (
              <p>
                Saved {save.data.savedFields} {save.data.savedFields === 1 ? "detail" : "details"}{" "}
                and {save.data.savedPhotos} {save.data.savedPhotos === 1 ? "photo" : "photos"}.
              </p>
            )}
            {save.data.savedFirstViewLinks > 0 && (
              <p>
                Saved {save.data.savedFirstViewLinks} firstVIEW{" "}
                {save.data.savedFirstViewLinks === 1 ? "source link" : "source links"}. Open them
                under <strong>firstVIEW photo links</strong> on the look.
              </p>
            )}
            {save.data.savedAngleLinks > 0 && (
              <p>
                Saved {save.data.savedAngleLinks} additional photo{" "}
                {save.data.savedAngleLinks === 1 ? "link" : "links"}.
              </p>
            )}
            {save.data.dismissed > 0 && (
              <p>
                Dismissed {save.data.dismissed}{" "}
                {save.data.dismissed === 1 ? "suggestion" : "suggestions"}.
              </p>
            )}
            {save.data.issues.length > 0 && (
              <details open className="review-note">
                <summary>
                  {save.data.issues.filter((issue) => issue.kind === "failed").length} failed ·{" "}
                  {save.data.issues.filter((issue) => issue.kind === "skipped").length} skipped
                </summary>
                <ul>
                  {save.data.issues.map((issue, i) => (
                    <li key={i}>
                      {issue.title} · {issue.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {save.data.skippedPhotos > 0 && (
              <p>
                {save.data.skippedPhotos}{" "}
                {save.data.skippedPhotos === 1 ? "photo stayed" : "photos stayed"} as links.
              </p>
            )}
            {save.data.skippedReferences > 0 && (
              <p>Some references could not be updated. Scan again to see what’s left.</p>
            )}
            {save.data.photoStop && <p>{save.data.photoStop}</p>}
            {save.data.cleanupUnconfirmed && (
              <p>One or more photo files may need cleanup in private storage.</p>
            )}
            {save.data.interrupted && (
              <p>The connection stopped partway through. Scan again to see what’s left.</p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
