# On-foot drawing studies

The atlas draws one right foot per pose and camera. It is a visual vocabulary aid. The shapes cannot establish a person's measurements, fit, pressure, gait or comfort. The reference photographs stay external to the repository and the application.

Follow the [illustration standards](STANDARDS.md#illustrations) for the first prototype and consult [ERR-01 through ERR-04](STANDARDS.md#mistake-register) when revising the atlas.

## Observations and registration (ANA-001)

The [D.A.F. barefoot sequence](https://www.daf-online.de/fileadmin/_processed_/5/a/csm_DAF-Startseitenbild_f6c103a08e.png) shows three degrees of heel elevation from the outer side. Locate the back of the heel, the narrowing above it, the outer ankle, the bend into the instep, the ball and the tips. Watch where the toes touch down relative to the rising heel. A tiptoe pose is useful for the bend at the forefoot. It does not show how a shoe supports a heel.

[Wan, Yick and Yu, table 5](https://ira.lib.polyu.edu.hk/bitstream/10397/65812/1/7_MEASUREMENT_%28PIRA%29.pdf) report the following group means in millimetres for three heel supports. These are observations in a study sample. No conversion from photograph pixels to millimetres is assumed.

| Measurement | Flat | 5 cm | 10 cm |
| --- | ---: | ---: | ---: |
| Ball width W1 | 90.5 | 90.3 | 89.0 |
| First joint height H1 | 26.8 | 26.9 | 26.9 |
| Fifth joint height H5 | 20.2 | 22.6 | 25.5 |

The change at the outside joint is a reason to inspect the lateral contour independently. Keep the toe box independent of the digits, especially in a pointed shoe. See [Chertenko and Booth](https://biblio.ugent.be/publication/8767746).

## Four poses and four views (ANA-002, ANA-003, LST-001)

The 600 × 500 coordinate system starts at the top left. In [foot.ts](../src/lib/shoe-art/foot.ts), the last registers the foot to an illustrated shoe bed. These are projected art coordinates, not a graded manufacturing last or a three-dimensional scan.

| Pose | Plates | Rear seat y | Side ankle x, y | Three-quarter ankle x, y |
| --- | --- | ---: | --- | --- |
| Level | F08, F09 | 435 | 158, 323 | 143, 329 |
| Low | F03, F06 | 373 | 158, 261 | 143, 198 |
| Raised sandal | F02, F05 | 306 | 180, 185 | 180, 161 |
| High pump | F01, F04, F07 | 246 | 135, 140 | 138, 105 |

The level leg has its own pose. Moving the sole alone cannot give a flat ankle. In side and three-quarter views the contour meets each bed separately. Overhead, trace the outside edge to the little toe and across to the big toe. The rear view narrows above the heel pad, with the shaft visible in front of the outsole. The rear heel defines a cutout for distant surfaces so the shared pass order remains intact.

[forefoot.ts](../src/lib/shoe-art/forefoot.ts) keeps separate visible edges for three views. In these examples the second digit extends farthest across the side image and the third lies lowest in the oblique image. Neither determines which digit is longest in plan. Compare the [overhead reference](https://nghianippersusa.com/blogs/news/45-unique-toenail-designs-for-every-occasion) and [rear reference](https://www.asos.com/fr/simmi-wide-fit/simmi-london-wide-fit-marnie-sandales-minimalistes-beige/prd/209872844) only for visible relationships. They show other people and shoes.

## Repeating the F02 comparison (ILL-001)

1. Render F02 in Leather, worn. Capture the actual outer path inside the foot layer before the near straps cover it. Use identical placement for the old and new paths. The baseline was revision `68b743a4`.
2. For the [side reference from SAPPUN via MUSINSA](https://global.musinsa.com/nz/goods/5090979), scale the entire portrait to 750 × 900, preserve its aspect ratio and place the photo origin at (−108, −275) in the view. Compare the shin edge above the buckle, the front of the instep and the start of the forefoot. Check the underside at the heel and ball separately.
3. For the [New Look photograph via Zalando](https://www.zalando.ie/new-look-sandals-beige-zir034w7o-001.html), scale the photo to 570 units wide at its native aspect ratio and place its origin at (86, −210). Compare the nearer foot. Check how the strap covers the little toe and how the pads overlap. The rear edge is partly outside this photograph.
4. Ignore areas hidden by straps when judging a contour. Keep the atlas upright and T-bar designs. The reference sandals use different closures. The two photos guided the curves and cannot serve as independent validation.

The side comparison on 30 December sampled the right edge of the filled body path on a 600 × 500 raster at half coverage. The photograph column is a visual estimate. These rows describe the drawing change, not a general accuracy score.

| Row y | Approximate photo x | Original path x | Revised path x |
| ---: | ---: | ---: | ---: |
| 120 | 282 | 227 | 281 |
| 234 | 333 | 254 | 334 |
| 306 | 394 | 306 | 395 |

## Atlas integration (ILL-002)

Compare F02 with F05. The T-bar should be the only construction change. Toggle the foot and finish. The straps should stay attached to the same bed and the rear shaft should remain visible. Check the remaining pairs listed above using the same camera. Inspect F08 and F09 at the lower edge of the three-quarter frame and F04 through the cutaway. The current review covers drawn views and the two F02 overlays. Independent on-foot review of the other families, a second model for F02 and signed-in UI acceptance remain open.
