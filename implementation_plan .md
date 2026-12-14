# Interactive 3D Gallery Globe — Implementation Plan

> **Target Repository:** `roshen-reji/webrep1` (SvelteKit 5 + Tailwind v4 + ImageKit — IEEE SB CE KGR)
>
> **Reference Inspiration:** `https://bleibtgleich.dev/` (Work 24–26 rotating 3D sphere, Hover + Press-and-Hold-to-Inspect interaction, Sphere / Cards view switcher)
>
> **Execution Target:** Antigravity Agentic IDE (autonomous, phased execution with built-in verification)

---

## 0. Architectural Decision & Optimization Audit

Instead of adding Three.js/WebGL (~160 KB gzipped, breaks animated GIFs and crisp SVGs, complicates ImageKit CORS textures, and strips native `<img>` accessibility), this implementation uses a **Zero-Dependency Hybrid 3D-Projected DOM + 2D Canvas Engine**:

1. **Background Atmosphere (`<canvas>`):** Renders subtle rotating latitude/longitude wireframe rings, polar axis markers, and a soft radial depth halo using live CSS variables (reusing the `MutationObserver` + `IntersectionObserver` + `dpr <= 2` pattern from `DotMatrixCanvas.svelte`).
2. **Foreground Projected DOM Layer:** Each photo is a real semantic `<button>` + `<img />` positioned in 3D space via Fibonacci sphere math and projected onto 2D screen coordinates (`translate3d` + `scale` + `opacity` + quantized `z-index`).
3. **Imperative 60fps Loop:** Keep per-frame angles (`rotX`, `rotY`, `velX`, `velY`) and projected transforms in plain non-reactive JS variables inside `requestAnimationFrame`, writing directly to bound DOM refs. Reserve Svelte 5 `$state` strictly for discrete UI transitions (`hoveredId`, `heldPhoto`, `isDragging`, `viewMode`).
4. **View Switcher (`Sphere / Archive Grid`):** Lets users toggle seamlessly between the interactive 3D globe and the existing filtered archive grid (which also serves as the automatic `prefers-reduced-motion` default).

---

## 1. Pre-Flight Context Ingestion (Antigravity Mandatory Step)

Before editing any file, read these files in parallel to verify Svelte 5 rune patterns, CSS tokens, and existing gallery wiring:

1. `AGENT.md` & `design.md` — Coding rules, color tokens, typography, and motion philosophy.
2. `src/app.css` — Live `:root` and `:root.dark` CSS custom properties (`--bg-canvas`, `--bg-surface`, `--ieee-blue`, `--ieee-sky`, `--ieee-navy`, `--ieee-ink`, `--border-hairline`).
3. `src/routes/gallery/+page.svelte` & `src/routes/gallery/+page.server.ts` — Existing gallery data, filters, and `<dialog>` lightbox.
4. `src/lib/components/layout/BlurImage.svelte` — Current ImageKit `buildTransformUrl()` logic.
5. `src/lib/utils/compress.ts` & `src/lib/components/admin/ImageUploader.svelte` — Client-side upload/compression pipeline.
6. `src/lib/components/tactile/DotMatrixCanvas.svelte` — Reference pattern for `MutationObserver` theme sync and `IntersectionObserver` pause.

---

## 2. File Map (Create & Modify)

Keep `src/routes/gallery/+page.server.ts` and `createIsrConfig(3600)` untouched—no database schema migrations or new npm dependencies are required.

| File | Action | Responsibility |
| :--- | :--- | :--- |
| `src/lib/utils/media-format.ts` | **NEW** | Detects image format (`.svg`, `.gif`, `.png`, `.webp`, `.avif`, `.jpg`, `.heic`, `.bmp`), builds format-safe ImageKit transform URLs, and computes clamped tile dimensions from natural aspect ratio. |
| `src/lib/components/public/GalleryGlobe.svelte` | **NEW** | 3D Fibonacci sphere math, pointer trackball inertia, Canvas wireframe backdrop, imperative 60fps `rAF` DOM updater, and the 4-state Hover + Hold-to-Inspect pointer controller. |
| `src/lib/components/public/GalleryInspectOverlay.svelte` | **NEW** | Spring-animated Hold-to-Inspect stage: renders the held image uncropped (`object-contain`), theme-adaptive frosted scrim, telemetry HUD (`[CHAPTER] · YEAR · FORMAT`), and release-to-return transition. |
| `src/routes/gallery/+page.svelte` | **UPDATE** | Integrates the `Sphere / Archive Grid` mode toggle, mounts `GalleryGlobe` synced to `filteredPhotos`, adds `data-section-label` hooks for `YutoriScrollbar`, and fixes existing lightbox theme tokens. |
| `src/lib/components/layout/BlurImage.svelte` | **UPDATE** | Preserves vector `.svg` and animated `.gif` fidelity inside `buildTransformUrl()` instead of forcing lossy `f-auto` re-encoding on every URL. |
| `src/lib/utils/compress.ts` & `src/lib/components/admin/ImageUploader.svelte` | **UPDATE** | Expands accepted formats (`.svg`, `.gif`, `.avif`, `.heic/.heif`, `.bmp`, `.png`, `.jpg`, `.webp`) and routes smartly: raster compression with alpha preservation vs. passthrough for SVG/animated GIF/HEIC. |

---

## 3. 3D Globe Math, Physics & 60fps Optimization

### 3.1 Uniform Distribution (Fibonacci Golden Spiral)

Distribute $N$ photos across a unit sphere so tiles never cluster at the poles:

$$\phi = \pi (3 - \sqrt{5}), \quad y_i = 1 - \frac{2i + 1}{N}, \quad r_i = \sqrt{1 - y_i^2}, \quad \theta_i = \phi \cdot i$$

$$(x_i, y_i, z_i) = (r_i \cos\theta_i,\; y_i,\; r_i \sin\theta_i)$$

### 3.2 Density Guardrails (For Filtered Views)

* **Dense galleries ($N > 24$ desktop, $N > 16$ mobile):** Cap active globe nodes at `MAX_SPHERE_NODES` to prevent visual overlap and keep mobile frame budgets under `16.6ms`. Display a compact pill (`Showing 24 of N • View All in Grid` or a `Shuffle Batch` button).
* **Sparse filters ($1 \le N \le 5$):** Automatically switch geometry from a full 3D sphere to a tilted **Equatorial Orbital Ring** ($y_i = 0$, evenly spaced by $\frac{2\pi}{N}$) so 2–5 filtered photos still look balanced and intentional.

### 3.3 Perspective Projection & Depth Cueing

Rotate each point by yaw ($\text{rotY}$) then pitch ($\text{rotX}$), then project with focal length $f = 2.8 R$:

$$s = \frac{f}{f - z' \cdot R}, \quad u = x' \cdot R \cdot s, \quad v = y' \cdot R \cdot s$$

* **Quantized Stacking:** `zIndex = Math.round((z' + 1) * 100)`.
* **Depth Cueing:** Map $z' \in [-1, 1]$ smoothly to opacity (`0.16 → 1.0`) and scale (`0.60 → 1.08`).
* **Hit-Test Isolation:** Set `el.style.pointerEvents = z' > -0.1 ? 'auto' : 'none'` so users never accidentally hover or hold a dimmed photo on the back hemisphere.
* **Inertial Trackball Physics:**
  * Idle ambient rotation: `baseVelY = 0.0022 rad/frame` (gently tilts on pointer parallax when unhovered).
  * Dragging injects angular velocity from `pointermove` delta; releasing applies exponential damping (`vel *= 0.94`) before blending smoothly back to ambient drift.
* **Visibility & Motion Safety:** Gate the `rAF` loop with `IntersectionObserver` (pauses completely when scrolled out of view). When `prefers-reduced-motion: reduce` is active, disable ambient spin and default to drag-only or Archive Grid view.

---

## 4. Hover & Hold-to-Inspect Pointer State Machine

Implement a strict 4-state pointer controller on the globe stage to prevent gesture conflicts between spinning, holding, and clicking:

```text
IDLE
 ├── pointerenter(tile) ──► HOVERING
 │     • Smoothly damp ambient angular velocity to 15% (soft brake, no jolt)
 │     • Elevate tile outward (+8% scale, crisp 1px var(--ieee-blue) border)
 │     • Subtle dim on sibling tiles (opacity * 0.78)
 │     • Show floating HUD pill: "[CS] · 2026 — Photo Title" + "HOLD TO INSPECT"
 │     • Prefetch full-res ImageKit URL (w-1400) in background
 │
 ├── pointerdown(tile) ──► PRESSING (capture pointerId, record startX/startY, startTime)
 │     • Immediately start SVG circular charge ring around cursor/tile (0ms visual response)
 │     • Freeze globe rotation gently
 │     │
 │     ├── pointermove > 6px (before 220ms) ──► DRAGGING
 │     │     • Cancel hold timer & ring; spin globe with pointer delta + inertia
 │     │
 │     ├── stationary >= 220ms ──► INSPECTING_HOLD
 │     │     • Trigger subtle navigator.vibrate?.(10) on supported mobile devices
 │     │     • Globe recedes behind frosted theme scrim (scale 0.94, blur 6px)
 │     │     • GalleryInspectOverlay springs held photo to center at full aspect ratio
 │     │     • Displays full title, [SOCIETY] badge, year, linked event, caption, & format tag
 │     │     • pointerup / pointercancel ──► smoothly springs back to IDLE & resumes orbit
 │     │
 │     └── pointerup < 220ms & move <= 6px ──► QUICK_CLICK
 │           • Opens existing persistent <dialog> lightbox (for keyboard ←/→ browsing)
```

### Mobile Touch Hardening

* Apply `touch-action: none`, `select-none`, and `-webkit-touch-callout: none` on the globe stage, plus `draggable="false"` and `pointer-events-none` on inner `<img>` elements.
* Intercept `oncontextmenu={(e) => e.preventDefault()}` on globe tiles so long-pressing on iOS Safari and Android Chrome activates **Hold-to-Inspect** instead of the native "Save Image" sheet.

---

## 5. Universal Standard Image Format & Aspect Ratio Support

### 5.1 Display Pipeline (`src/lib/utils/media-format.ts`)

| Format | Globe Thumbnail (`ik.imagekit.io`) | Hold-to-Inspect / Lightbox | Special Handling |
| :--- | :--- | :--- | :--- |
| **JPEG / JPG** | `tr=w-400,f-auto,q-80` | `tr=w-1400,f-auto,q-88` | Standard progressive BlurHash fade-in. |
| **PNG / WebP / AVIF** | `tr=w-400,f-auto,q-82` | `tr=w-1400,f-auto,q-90` | Preserves alpha transparency on a clean `var(--bg-surface)` card plate. |
| **Animated GIF** | Direct URL (skip `f-auto`) | Direct original URL | Prevents ImageKit `f-auto` from flattening animations to a static frame. |
| **SVG** | Direct original URL (skip `tr=`) | Direct original URL | Renders crisp vectors with `object-contain` + subtle padding. |
| **BMP / TIFF / HEIC** | `tr=w-400,f-auto,q-82` | `tr=w-1400,f-auto,q-88` | ImageKit edge transcodes legacy/Apple formats automatically into WebP/AVIF. |

* **Adaptive Aspect Ratios:** Read `img.naturalWidth / img.naturalHeight` via `onload` to fit each tile inside a balanced footprint (`maxWidth: 184px`, `maxHeight: 184px` desktop; `128px` mobile) with ratio clamped between `0.62` (portrait) and `1.75` (landscape). In **Hold-to-Inspect** and **Lightbox**, always render `object-contain` inside `max-w-[90vw] max-h-[78vh]` so zero pixels are cropped.
* **Bandwidth Guard:** Globe tiles load `w-400` thumbnails (~15–35 KB each) and only prefetch `w-1400` on hover/hold.

### 5.2 Admin Upload Pipeline (`compress.ts` & `ImageUploader.svelte`)

* Update `<input accept="...">` to allow: `image/jpeg,image/png,image/webp,image/avif,image/gif,image/svg+xml,image/bmp,image/heic,image/heif,.heic,.heif`.
* In `compressImageToWebP()`:
  * **Static rasters (`jpeg`, `png`, `webp`, `avif`, `bmp`):** Keep in-browser Canvas → WebP compression (`≤1600px`, `<180 KB`) + BlurHash generation (preserving PNG alpha).
  * **Vectors (`image/svg+xml`) & animated GIFs (`image/gif`):** Skip Canvas rasterization; upload original directly to ImageKit (enforcing a `2 MB` client-side cap) with fallback BlurHash.
  * **Apple `HEIC/HEIF`:** Wrap `createImageBitmap(file)` in `try/catch`; if browser decoding fails and size `< 4 MB`, pass directly to ImageKit for edge `f-auto` transcoding.

---

## 6. Light & Dark Mode Color Adaptation

Bind every visual layer exclusively to existing `src/app.css` tokens so toggling `.dark` updates everything in 1 frame with zero flicker:

| Element | Light Mode (`:root`) | Dark Mode (`:root.dark`) | Implementation |
| :--- | :--- | :--- | :--- |
| **Stage Backdrop** | `var(--bg-canvas)` (`#FAFBFD`) | `var(--bg-canvas)` (`#08111F`) | Subtle radial vignette blending into page canvas. |
| **Wireframe Globe Rings** | `rgba(0, 98, 155, 0.14)` (`--ieee-blue`) | `rgba(56, 163, 224, 0.18)` (`--ieee-sky`) | Canvas reads computed CSS vars via `MutationObserver` on `<html>` class. |
| **Tile Frame & Plate** | `var(--bg-surface)` + `1px var(--border-hairline)` | `var(--bg-surface)` + `1px var(--border-hairline)` | Hover highlights border to `var(--ieee-blue)` / `var(--ieee-sky)`. |
| **Hold-to-Inspect Scrim** | `color-mix(in srgb, var(--bg-canvas) 86%, transparent)` | `color-mix(in srgb, var(--bg-canvas) 88%, transparent)` | Zero hardcoded hex; paired with `backdrop-blur-md`. |
| **HUD Typography & Ring** | `var(--ieee-navy)` & `var(--ieee-blue)` | `var(--ieee-ink)` & `var(--ieee-cyan)` | Monospace telemetry in `JetBrains Mono`; titles in `Space Grotesk`. |
| **Existing Lightbox Fix** | Replace `text-[var(--text-primary)]` → `text-[var(--ieee-navy)]` and `bg-slate-950` → `bg-[var(--bg-surface-muted)]` in `src/routes/gallery/+page.svelte`. | Same CSS variables adapt cleanly | Fixes broken dark-only image well and undefined CSS var. |

---

## 7. Phased Execution & Verification Checklist

### Execution Order
1. **Phase 1 (Media Pipeline):** Create `src/lib/utils/media-format.ts`; update `BlurImage.svelte`, `compress.ts`, and `ImageUploader.svelte`.
2. **Phase 2 (Inspect Overlay):** Build `src/lib/components/public/GalleryInspectOverlay.svelte`.
3. **Phase 3 (3D Globe Engine):** Build `src/lib/components/public/GalleryGlobe.svelte`.
4. **Phase 4 (Gallery Page Integration):** Update `src/routes/gallery/+page.svelte` with the `Sphere / Archive Grid` switcher, synchronized filters, `data-section-label` hooks, and lightbox token fixes.

### Post-Flight Verification Commands

```bash
npm run check
npm run build
```

### QA Acceptance Criteria

* [ ] **Zero Build/Type Errors:** `npm run check` and `npm run build` pass cleanly with zero Svelte 5 rune warnings.
* [ ] **Live Theme Parity:** Toggling `light ↔ dark` while spinning *and* while holding a photo flips Canvas rings, tile plates, and scrim instantaneously.
* [ ] **Gesture Disambiguation:** Drag (`> 6px`) spins with inertia; stationary hold (`>= 220ms`) opens Hold-to-Inspect without native context menu; release springs back; quick tap opens the `<dialog>` lightbox.
* [ ] **Universal Format Support:** `16:9` JPEG, `9:16` transparent PNG, animated GIF, and vector SVG all render cleanly without cropping or animation loss.
* [ ] **Reduced Motion:** Enabling `prefers-reduced-motion: reduce` halts auto-rotation immediately.