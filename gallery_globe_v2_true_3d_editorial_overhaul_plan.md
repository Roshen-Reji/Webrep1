# Gallery Globe v2 — True 3D Editorial Overhaul Plan

> **Target Repository:** `roshen-reji/webrep1` (SvelteKit 5 + Tailwind v4 — IEEE SB CE KGR)
>
> **Objective:** Upgrade the existing `GalleryGlobe.svelte` and `src/routes/gallery/+page.svelte` from a flat 2D billboard + wireframe HUD into a **true 3D surface-tangent editorial sphere** matching `https://bleibtgleich.dev/` (Work 24–26), while preserving light/dark mode adaptation, universal image formats, and Hover + Hold-to-Inspect.
>
> **Execution Target:** Antigravity Agentic IDE

---

## 1. Visual Gap Analysis (Current Build vs. Target Reference)

Before writing code, audit these 5 exact differences between the current implementation and the target reference:

| Aspect | Current Build (To Fix) | Target Reference (`bleibtgleich.dev` adapted for IEEE) |
| :--- | :--- | :--- |
| **3D Card Geometry** | Flat 2D billboards (`translate3d` + `scale`) that always face straight at the camera. | **True 3D surface-tangent planes** (`transform-style: preserve-3d`) that physically tilt, foreshorten, and turn edge-on as they curve around the sphere. |
| **Background & Wireframe** | Visible `<canvas>` latitude/longitude wireframe rings, polar `+` crosshairs, and radial glow. | **Zero wireframe, zero glow.** Pure, clean `var(--bg-canvas)` backdrop so the floating 3D cards themselves define the sphere's volume. |
| **Stage Chrome & Borders** | Trapped inside a bordered box with `3D SPHERE // 8 PHOTOS` and `DRAG TO ORBIT...` HUD pills. | **Full-bleed, borderless editorial stage.** No container border, no HUD pills cluttering the canvas. |
| **Editorial Typography** | No flanking display type or corner watermarks. | Massive bold flanking labels (`Gallery` on left, dynamic year span e.g. `24–26` on right) + ultra-subtle giant bottom corner watermarks (`IEEE SB` / `CE KGR`). |
| **Card Framing & Depth** | Heavy glowing borders; back cards look muddy. | Crisp, minimalist matte frames (`var(--bg-surface)` / high-contrast dark frame in light mode, subtle `var(--border-hairline)` in dark mode) with clean atmospheric fade (`opacity: 0.10–0.22`) on the back hemisphere. |

---

## 2. Pre-Flight Context Ingestion

Read these files first to understand the existing v1 implementation before modifying:

1. `src/lib/components/public/GalleryGlobe.svelte` — Current 2D projection loop, canvas wireframe, and pointer state machine.
2. `src/lib/components/public/GalleryInspectOverlay.svelte` — Existing Hold-to-Inspect overlay (keep intact).
3. `src/routes/gallery/+page.svelte` — Page layout, filter bar, `Sphere / Grid` toggle, and lightbox.
4. `src/app.css` — Theme variables (`--bg-canvas`, `--bg-surface`, `--ieee-navy`, `--ieee-ink`, `--ieee-blue`, `--border-hairline`).

---

## 3. Core Engine Upgrade: True 3D Surface-Tangent Sphere (`preserve-3d`)

Replace the flat 2D billboard math in `GalleryGlobe.svelte` with a **true 3D CSS perspective scene** driven by an imperative `requestAnimationFrame` loop:

### 3.1 Scene & Container Hierarchy
```html
<!-- Outer full-bleed viewport stage -->
<div class="relative w-full h-[78vh] min-h-[540px] max-h-[820px] overflow-hidden select-none touch-none">
  <!-- Layer 1: Editorial Flanking & Watermark Typography (pointer-events-none) -->
  <!-- Layer 2: 3D Perspective Viewport -->
  <div class="absolute inset-0 flex items-center justify-center" style="perspective: 1150px; perspective-origin: 50% 50%;">
    <!-- Rotating 3D Sphere Rig -->
    <div bind:this={sphereRigEl} class="relative w-0 h-0" style="transform-style: preserve-3d;">
      <!-- Each photo card sits tangent to the sphere surface -->
      {#each nodes as node, i (node.id)}
        <button bind:this={tileEls[i]} ... />
      {/each}
    </div>
  </div>
</div>
```

### 3.2 Surface-Tangent Placement Math
For each photo $i \in [0, N-1]$, compute its spherical coordinates using the **Fibonacci Golden Spiral**:

$$
\phi = \pi (3 - \sqrt{5}), \quad y_i = 1 - \frac{2i + 1}{N}, \quad \text{lat}_i = \arcsin(y_i), \quad \text{lon}_i = (\phi \cdot i) \bmod 2\pi
$$

Position each tile **once** (or on radius resize) tangent to the sphere's outer surface so it naturally curves and foreshortens in 3D space:

```css
transform:
  translate(-50%, -50%)
  rotateY(${lonDeg}deg)
  rotateX(${-latDeg}deg)
  translateZ(${radius}px);
backface-visibility: visible; /* Back-side cards stay faintly visible like bleibtgleich.dev */
```

### 3.3 Imperative 60fps Rotation & Atmospheric Depth Fading
Inside `requestAnimationFrame` (zero Svelte `$state` writes per frame):
1. **Rotate the single `sphereRigEl`:**
   ```ts
   sphereRigEl.style.transform = `rotateX(${rotXDeg}deg) rotateY(${rotYDeg}deg)`;
   ```
   Because `sphereRigEl` has `transform-style: preserve-3d`, rotating this single element automatically rotates all $N$ cards in true 3D perspective with hardware-accelerated foreshortening!
2. **Compute per-card camera-facing depth ($z' \in [-1, 1]$)** using the unit normal $(x_i, y_i, z_i)$ rotated by `(rotX, rotY)`:
   * **Front hemisphere ($z' > 0$):** Smoothly map opacity from `0.55` (near silhouette edge) to `1.0` (front center).
   * **Back hemisphere ($z' \le 0$):** Fade cleanly into the canvas (`opacity: 0.10 → 0.24`), matching the ghostly far-side cards in `bleibtgleich.dev`.
   * **Pointer Gating:** Set `tileEl.style.pointerEvents = z' > 0.05 ? 'auto' : 'none'` so users can only hover/hold front-facing cards and never accidentally trigger back-hemisphere tiles.
3. **Hover & Hold Micro-Lift:**
   * When a tile is hovered, smoothly interpolate its `translateZ` outward by `+22px` and scale to `1.04` (while keeping its 3D tangent angle or gently easing toward the camera), and softly brake the sphere's angular velocity to `12%`.

---

## 4. Strip Sci-Fi HUD Chrome & Add Editorial Typography

### 4.1 Remove from `GalleryGlobe.svelte`
* **Delete** the `<canvas>` wireframe element and all latitude/longitude drawing code + `MutationObserver` canvas redraw logic.
* **Delete** the outer bordered card container (`border`, `rounded`, `bg-[var(--bg-surface)]` box). The globe must float directly on `var(--bg-canvas)`.
* **Delete** the top-left `3D SPHERE // N PHOTOS` badge and the bottom-center `DRAG TO ORBIT · HOLD TILE TO INSPECT · TAP FOR LIGHTBOX` pill.

### 4.2 Add Bleibtgleich-Inspired Editorial Framing (IEEE Identity)
Place these `pointer-events-none select-none` typographic anchors inside the full-bleed stage:
* **Mid-Left Anchor (`left-6 md:left-12 top-1/2 -translate-y-1/2`):**
  * Bold display title in `Space Grotesk` (`clamp(2.5rem, 5.5vw, 5rem)`, `font-bold`, `tracking-tight`, `leading-none`): **`Gallery`** (or active society filter short-code if filtered).
  * Color: `text-[var(--ieee-navy)] dark:text-[var(--ieee-ink)]`.
* **Mid-Right Anchor (`right-6 md:right-12 top-1/2 -translate-y-1/2`):**
  * Dynamic year span derived from the current `filteredPhotos` array (e.g., **`24–26`** or **`2026`** if a single year is filtered), same `Space Grotesk` display scale and weight.
* **Bottom Corner Watermarks (`bottom-2 left-4 md:left-10` & `bottom-2 right-4 md:right-10`):**
  * Giant architectural watermark text (`clamp(3rem, 7.5vw, 6.5rem)`, `font-bold`, `tracking-tighter`, `leading-none`): **`IEEE SB`** (bottom-left) and **`CE KGR`** (bottom-right).
  * Color: `text-[var(--ieee-navy)]/[0.06] dark:text-[var(--ieee-ink)]/[0.06]` — subtle, crisp, adapts automatically to both light and dark mode.

---

## 5. Card Styling, Aspect Ratios & Density Polish

* **Clean Minimalist Frame:**
  * Remove heavy colored glows and thick rounded corners. Use crisp `rounded-[2px]` or sharp `rounded-none` corners with a subtle matte border (`p-1.5 bg-[var(--ieee-navy)] dark:bg-[var(--bg-surface)]` or `border border-[var(--border-hairline)]`) so photos pop with high-fashion editorial contrast in both light and dark mode.
* **True Aspect-Ratio Variety:**
  * Preserve each photo's natural aspect ratio (portrait, landscape, square) clamped between `0.65` and `1.65`, with base footprint `~175px` desktop / `~120px` mobile.
* **Smart Sphere Radius & Density:**
  * Scale `radius` proportionally to viewport (`Math.min(stageWidth, stageHeight) * 0.36`, clamped `170px–300px` desktop, `130px–190px` mobile).
  * When `filteredPhotos.length` is small (e.g., `6–10` items), slightly tighten the radius (`0.88x`) and increase tile base size (`1.12x`) so the sphere still feels sculptural and full.

---

## 6. Preserve Existing v1 Capabilities (Do Not Regress)

* **Hover + Press-and-Hold-to-Inspect:** Keep the 4-state pointer controller (`IDLE` → `HOVERING` → `PRESSING` → `DRAGGING` / `INSPECTING_HOLD` / `QUICK_CLICK`) and `GalleryInspectOverlay.svelte` fully functional.
* **Universal Image Formats:** Keep `src/lib/utils/media-format.ts` (`SVG`, `GIF`, `PNG`, `WebP`, `AVIF`, `JPG`, `HEIC`, `BMP`) untouched.
* **Sphere / Grid Switcher & Filters:** Keep the compact `Sphere / Archive Grid` toggle and Year/Chapter filters cleanly positioned in the page header above the full-bleed stage in `src/routes/gallery/+page.svelte`.
* **Reduced Motion:** Keep `prefers-reduced-motion: reduce` support (halts ambient rotation, allows manual drag or defaults to Archive Grid).

---

## 7. Phased Execution & Verification Checklist

### Execution Order
1. **Phase 1 (`GalleryGlobe.svelte`):** Remove `<canvas>` wireframe & HUD pills; implement the `perspective` + `transform-style: preserve-3d` surface-tangent sphere rig; wire the imperative `rAF` rotation + depth-opacity + `pointer-events` gating; add the editorial flanking typography (`Gallery`, dynamic `24–26`, `IEEE SB` / `CE KGR` watermarks).
2. **Phase 2 (`src/routes/gallery/+page.svelte`):** Remove any outer container constraints/borders around `GalleryGlobe` so the sphere stage spans full viewport width (`w-full`) cleanly under the compact filter/mode header.
3. **Phase 3 (Build & Visual QA):** Run type-check and build, then verify against the reference.

### Post-Flight Verification Commands
```bash
npm run check
npm run build
```

### Visual QA Acceptance Criteria
- [ ] **True 3D Foreshortening:** Cards near the left, right, top, and bottom edges of the sphere visibly angle away in 3D perspective and turn nearly edge-on at the silhouette.
- [ ] **Zero Wireframe / Zero Box:** No latitude/longitude rings, no glowing orb, no outer border box, and no `3D SPHERE // N PHOTOS` or `DRAG TO ORBIT` pills.
- [ ] **Editorial Typography:** Bold `Gallery` (left) and dynamic year range `24–26` (right) frame the sphere; subtle `IEEE SB` and `CE KGR` watermarks anchor the bottom corners.
- [ ] **Light & Dark Parity:** Switching between Light (`#FAFBFD`) and Dark (`#08111F`) updates the canvas, typography, watermarks, card frames, and Hold-to-Inspect scrim cleanly.
- [ ] **Gestures Intact:** Dragging orbits with smooth inertia; hovering brakes rotation and lifts the card; holding (`>= 220ms`) opens `GalleryInspectOverlay`; tapping opens the `<dialog>` lightbox.