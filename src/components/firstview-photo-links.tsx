import { readFirstViewLinks } from "@/lib/firstview-links";
import { readFillList } from "@/lib/collection-fill";

export function FirstViewPhotoLinks({ metadata }: { metadata: unknown }) {
  const links = readFirstViewLinks(metadata);
  const angles = readFillList(metadata, "angles");
  if (!links.length && !angles.length) return null;
  return (
    <>
      {angles.length > 0 && (
        <details>
          <summary>Additional photo links ({angles.length})</summary>
          <ul>
            {angles.map((angle, i) => (
              <li key={angle.value}>
                <a href={angle.value} target="_blank" rel="noopener noreferrer">
                  {angle.field === "detail_link" ? "Close-up" : "Runway angle"} {i + 1}
                </a>
                {" · "}
                <a href={angle.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Source
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {links.length > 0 && (
        <details>
          <summary>firstVIEW photo links</summary>
          <ul>
            {links.map((photo) => (
              <li key={photo.id}>
                <a href={photo.url} target="_blank" rel="noopener noreferrer">
                  {photo.kind === "runway" ? "Runway photo" : "Close-up"}
                </a>
                {" · "}
                {photo.match === "visual" ? "Matched by outfit" : "Added during review"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
