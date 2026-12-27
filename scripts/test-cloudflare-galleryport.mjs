import { runBrowserGallery } from './cloudflare-galleryport.mjs';

// A controlled gallery with two slides, two image sizes, and a looping Next.
const fixture = `<!doctype html><html><head><base href="https://example.invalid/"></head><body>
<button id="all" onclick="document.getElementById('gallery').hidden=false;this.hidden=true">View all</button>
<section id="gallery" hidden><img id="photo" data-srcset="look-1.jpg?w=400 400w, look-1.jpg?w=1200 1200w">
<button onclick="window.slide=window.slide===1?2:1;document.getElementById('photo').setAttribute('data-srcset','look-'+window.slide+'.jpg?w=400 400w, look-'+window.slide+'.jpg?w=1200 1200w')">Next</button></section>
<script>window.slide=1</script></body></html>`;

try {
  const result = await runBrowserGallery({fixture, imageSelector:'#photo', maxSlides:5});
  const passed = result.diagnostics?.capability && result.diagnostics.viewAllClicked &&
    result.diagnostics.repeated && result.diagnostics.slides === 2 &&
    result.images?.length === 2 && result.images.every(image => image.rank === 1200);
  console.log(JSON.stringify({
    passed: Boolean(passed), capability: result.diagnostics?.capability,
    viewAllClicked: result.diagnostics?.viewAllClicked, slides: result.diagnostics?.slides,
    repeated: result.diagnostics?.repeated, imageCount: result.images?.length,
    largestVariants: result.images?.every(image => image.rank === 1200),
    warningCount: result.warnings?.length
  }));
  if (!passed) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Browser Run test failed.');
  process.exitCode = 1;
}
