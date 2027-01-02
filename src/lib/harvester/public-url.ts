// Page and photo links can appear in receipts and reviewed evidence.
// Keep credentials out of both the request and the stored URL.
const credential =
  /^(?:token|access[-_]?(?:token|key)|api[-_]?key|auth|authorization|signature|sig|password|pass|session(?:id)?|jwt|secret|key|policy|key-pair-id|x-amz-.*|x-goog-.*)$/i;

export function hasUrlCredentials(url: URL) {
  if (url.username || url.password) return true;
  const fragment = new URLSearchParams(url.hash.slice(1).replace(/^[^?]*\?/, ""));
  return [...url.searchParams.keys(), ...fragment.keys()].some((key) => credential.test(key));
}
