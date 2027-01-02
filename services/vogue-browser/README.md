# SRC-003 Vogue browser service

The Eye's Worker sends a server-to-server request to this service. The service
launches Chromium with Playwright, opens the collection, clicks View all when
found, and walks next controls. It returns image URLs, documented metadata,
warnings and selector diagnostics. The existing Eye import queue downloads
and stores the images. No AI model runs during an import.

Both **Scan collection** and **Fill missing info** first send only `pageUrl` to `POST /collect`.
The walker reads the public gallery grid, retains same-show preview labels
and can use the caption on the already visible photo. It never clicks
individual thumbnails in this mode. Both actions try **View all** and
**Show Collection** without checking the page for subscription wording.
For a **View all** button, the show links in its card group must all lead
to the requested runway slideshow. For a link, its own destination must
match. The scan excludes links to Backstage, details and other shows.
When only preview cards are available, the scan reports partial coverage
and includes the gallery total if the counter is visible.

After the preview appears, `POST /slides` accepts the same `pageUrl` and
`ids`, an array of 1–25 unique Vogue photo ID/filename pairs. Each batch
uses its own browser session. The response contains `slideLabels` and a
`stop` reason. It cannot replace the grid. The reader verifies the active
photo and same-show runway URL before returning any evidence. A visible
subscription screen stops the batch and preserves earlier matches.
Rebuild the self-hosted service to enable this endpoint. Older clients
can still opt into individual review within `/collect` via `reviewSlides`.

## Run

Build this directory as a Docker image on a container host with Chromium
support. The image and Playwright package versions must match.

    docker build -t the-eye-vogue-browser services/vogue-browser
    docker run --init --rm -p 8080:8080 \
      -e VOGUE_GALLERY_SERVICE_TOKEN="$VOGUE_GALLERY_SERVICE_TOKEN" \
      the-eye-vogue-browser

Set a long random token (at least 24 characters) in the host's secret manager.
Put the service behind HTTPS with a trusted certificate. Keep the token private.
The service exposes authenticated /health and /collect endpoints only. Do not
expose a raw Playwright debugging endpoint. Use an isolated container host;
browser workloads need a suitable sandbox and network egress controls.

In The Eye's server-side environment configure

- VOGUE_GALLERY_SERVICE_URL: the HTTPS base URL of this service
- VOGUE_GALLERY_SERVICE_TOKEN: the same secret as on the service

The service must be deployed and reachable from the app. A Cloudflare Worker
cannot launch the Docker Chromium binary locally. Hosting the service may
incur charges. Verify the host's request timeout allows a 110-second request.
If the app runtime does not expose server secrets through process.env, wire
these variables from the deployment's server-side environment bindings.

## Checks

Run the offline walker tests with Node 20 or newer

    cd services/vogue-browser
    npm test

An authenticated GET to /health launches and closes Chromium to check actual
availability. Retrieve a collection from The Eye to test live selectors.
Selectors are provisional. A repeated slide, missing control, deadline or
100-image limit can yield partial results. Review the stop reason and warnings.
A page with no supported photos returns NO_IMAGES_FOUND. HTTP 401/403 or
navigation failures are not bypassed.

Browser requests are limited to HTTPS Vogue hosts. Top-level navigation is
restricted to the supplied collection URL. No user cookies or login state
are imported. The current service permits one concurrent walk per instance.

The Chromium fixture test exercises the actual Playwright port without external
network access. Install the matching browser with `npx playwright install chromium`
inside the service directory, then run `npm run test:browser`. The optional
`CHROMIUM_EXECUTABLE_PATH` can point at an existing Chromium binary for tests.
