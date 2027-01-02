import type { ExtractionReportData } from "@/lib/harvester/extraction-report";

export function ExtractionReport({ report }: { report: ExtractionReportData }) {
  const { total, files, looks, numbered, models, credits, designers, checked, vogue } = report;
  if (!total) return null;
  const saved = files !== null;
  return (
    <section className="extraction-report" aria-label="Extraction report">
      <header>
        <h3>Extraction report</h3>
        <span>
          {total} {saved ? "saved references" : "photos in preview"}
        </span>
      </header>
      <dl>
        {saved && (
          <div>
            <dt>Private files</dt>
            <dd>
              {files} / {total}
            </dd>
          </div>
        )}
        <div>
          <dt>Look numbers</dt>
          <dd>
            {numbered} / {total}
          </dd>
        </div>
        <div>
          <dt>Photo credits</dt>
          <dd>
            {credits} / {total}
          </dd>
        </div>
        <div>
          <dt>Model names</dt>
          <dd>
            {models} / {total}
          </dd>
        </div>
        <div>
          <dt>Designer</dt>
          <dd>{saved ? designers + " / " + total : designers ? "Included" : "Blank"}</dd>
        </div>
      </dl>
      {numbered > 0 && (
        <p>
          {looks} distinct {looks === 1 ? "look" : "looks"} across {numbered} numbered{" "}
          {numbered === 1 ? "photo" : "photos"}.
        </p>
      )}
      {vogue && (
        <p>
          {checked
            ? saved
              ? "Slide checks recorded for " + checked + " of " + total + " photos at import."
              : "Source slides linked for " + checked + " of " + total + " photos."
            : saved
              ? "No individual slide checks recorded."
              : "Only labels shown with the available photos are included."}
          {numbered < total && " Slide positions alone don’t identify looks."}
        </p>
      )}
      {report.restricted ? (
        <p>
          A subscription screen limited this scan. Only public previews and visible labels could be
          checked.
        </p>
      ) : (
        report.incomplete && <p>The source scan ended early. More photos may be available.</p>
      )}
      {(models < total || credits < total) && (
        <p>
          Missing or conflicting labels stay blank.{" "}
          {saved
            ? "Fill missing info can check the source again."
            : "You can review the labels on each photo before saving."}
        </p>
      )}
    </section>
  );
}
