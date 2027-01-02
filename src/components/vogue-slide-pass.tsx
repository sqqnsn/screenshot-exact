import type { VogueSlidePass } from "./use-vogue-slides";

const reasons = {
  "access-restricted": "Vogue limited access to individual slides.",
  "rate-limited": "The browser service is busy. Wait a moment before retrying.",
  "browser-error": "The browser service could not run the slide check.",
  "connection-failed": "The connection to the browser service failed.",
  deadline: "The slide check ran out of time.",
  unavailable: "The slide check was interrupted.",
  unverified: "Some slides could not be matched to a photo.",
  paused: "Slide checks paused.",
};

export function SlideProgress({ pass, photos }: { pass: VogueSlidePass | null; photos?: number }) {
  if (!pass) return null;
  const { labels, targets, stop, signed } = pass;
  const running = !stop && labels.length < targets.length;
  return (
    <p role="status" className="review-note">
      {photos !== undefined &&
        photos + (photos === 1 ? " photo in preview. " : " photos in preview. ")}
      {running ? "Checking slide details" : "Slides checked"} · {labels.length} of {targets.length}{" "}
      with missing info.{" "}
      {running &&
        !!pass.retryAt &&
        "The browser service asked us to wait. Retrying automatically. "}
      {running &&
        (signed
          ? "You can save the suggestions you’ve chosen now."
          : "You can import now with the labels found so far.")}
      {stop &&
        reasons[stop] +
          (signed
            ? " Your suggestions are intact. Reopen Fill missing info to retry unfinished slides."
            : " Your photo selection is intact. You can import now or resume slide checks.")}
    </p>
  );
}
