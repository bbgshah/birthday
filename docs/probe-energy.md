# Read-only directional probe energy audit

Run from the repository root:

```sh
node scripts/check-probe-energy.mjs
node scripts/check-probe-energy.mjs archive.bin
node scripts/check-probe-energy.mjs --compare previous.bin candidate.bin
node --experimental-strip-types --test tests/probe-energy.test.mjs
```

The command writes JSON only to stdout. Redirect it to a report outside the
source tree if desired. It never invokes Vite, a renderer, the lighting
compiler or the bake receipt writer. Both the native runtime format parser and
the existing lossless archive parser validate structure, layer registry,
dimensions, finite layout values and directional/gallery boundary. The gallery
trailer remains opaque and is hashed separately; its lighting distribution is
not covered. Decompression is bounded by the runtime's 32 MiB archive limit.

Every directional voxel has three encoded direction channels and a
square-root encoded scalar alpha channel. The compiler and shader share a
range of 24: a code (a) decodes at the voxel centre to
(24(a/255)^2). This is the stored scalar fixture irradiance **proxy**, not
physical lux, not screen luminance and not direct emitted light. The native
shader subsequently applies directional facing, supply, layer colour, screen
content/tint/gain, interpolation and other lights/material response. Exposure
and tone mapping further separate it from rendered brightness. The report
therefore gives a Rec.709 linear-Y-weighted scalar integral as a *separate*
quantity, and a spatial volume integral (scalar × cubic metres) for comparison
across differently sized grids, not a physical energy measurement.

For each of the seven layers, the report includes:

- Exact 256-bin alpha histogram; zero and nonzero counts; min, p01, p05,
  median, p95, p99 and max for all voxels and lit voxels separately; mean,
  standard deviation and sum. Empty subsets have null statistics.
- Descriptive near-dark codes 1–4, upper codes 250–255, exact ceiling code
  255 count and fraction among illuminated voxels. A code at 255 is at the
  representation ceiling, not proof of upstream clipping: rounding can also
  reach it. Values above/below the encoding range and pre-encode NaN/Infinity
  cannot be recovered from a byte archive.
- Dark boundary, neutral direction in dark voxels, direction quantization and
  maximum decoded direction-length observations. Finite byte decoding is
  guaranteed; invalid/nonfinite layout metadata is rejected by native parser.
  These are QA observations, not arbitrary rejection thresholds.
- Peak sample voxel index, physical position and RGBA. An offline numeric
  neutral-reference chart at that location applies the real facing formula to
  ±X, ±Y, ±Z and the calibrated .02/.04/.18/.5/.9/1 linear reflectance
  swatches. This is a unit-supply linear-Y proxy, not a rendered swatch scene
  or BRDF simulation. A matching visual lighting reference scene is future
  rank 159 work.

Comparison mode emits observed reference/candidate ranges, exact layer and
gallery byte equality, same-grid identity, signed histogram/count/statistic
changes, mean/P95 and spatial integral changes. Histogram changes compare
distributions, not voxel correspondence. When the grid origin/size/step changes,
differences in support and coverage can account for changes. No subjective
brightness threshold can fail a valid archive.

## Actual published baseline (main 0c74c329)

Archive SHA-256:
`3fc1435b1d42cea67909363e121a0d6eb3df4ed8b9f57b496e4b10a254011311`.
1,181,745 compressed bytes, 3,981,400 uncompressed bytes,
1,759,850 gallery trailer bytes. All layers had zero lit boundary voxels,
zero non-neutral dark directions, zero off-quantization lit direction codes,
and zero nonfinite decoded scalars. The maximum decoded direction length
among all layers was 0.95186.

| Layer | Voxels | Nonzero | Codes 1–4 | Code 255 | Peak code | Lit mean scalar | Lit p95 scalar | Scalar × m³ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| fixed | 413664 | 62999 | 751 | 208 | 255 | 1.9021 | 7.6534 | 61351.67 |
| bedroom | 11552 | 3084 | 14 | 16 | 255 | 1.9977 | 7.4423 | 3154.46 |
| studioCeiling | 770 | 360 | 0 | 0 | 182 | 1.8268 | 4.7129 | 336.71 |
| studioStrip | 528 | 75 | 0 | 0 | 144 | 1.4292 | 7.2341 | 54.88 |
| foyerCove | 19656 | 9822 | 318 | 0 | 167 | 0.8713 | 3.9921 | 4381.83 |
| screen | 88128 | 55796 | 6106 | 0 | 106 | 0.0697 | 0.2691 | 1992.19 |
| hallPendant | 20808 | 10183 | 169 | 42 | 255 | 1.1474 | 4.4660 | 5982.18 |

Compare against prior campus archive SHA-256
`9659539d1455ca0cac303673c415fa87829840d279adc06200985ad6fcd34151`:
all six non-fixed layers and gallery trailer remain byte-identical. The
material-sensitive fixed layer's grid extent changed; its nonzero voxels
decreased by 3,364, ceiling codes by 3; lit mean increased by 0.0152, lit p95
decreased by 0.1067 and spatial integral decreased by 2,758.07. These
measurements characterize the encoded distribution, not a pass/fail visual
judgment. Exact self-comparison reports zero deltas and equality for all
layers. Synthetic tests cover known encoding, bins/percentiles, swatch Y
ratios, outliers, all-dark populations, malformed values and changed grids.
The current archive test matches existing native probeStats counts, peak,
rounded energy and data hashes.
