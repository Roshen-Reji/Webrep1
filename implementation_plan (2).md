# Gallery Globe v4 — Smooth FLIP Expand & Return Animation Plan

> **Target Repository:** `Roshen-Reji/Webrep1` (`main` branch — SvelteKit 5 + Tailwind v4 — IEEE SB CE KGR)
>
> **Objective:** Replace the instant pop-in/loading modal on the Gallery page with a **buttery 60fps shared-element (FLIP) animation** where clicking or holding a photo smoothly lifts it from its **exact position on the 3D globe** to the expanded center view, and closing/releasing smoothly flies it **back to its exact slot on the globe** before the globe resumes spinning.
>
> **Execution Target:** Antigravity Agentic IDE

## 1. User Experience & Motion Flow

1. **Zero-Flash Lift-Off (Open):**

   * The instant a user clicks (lightbox) or holds (`>= 220ms`) a photo on the globe:

     1. **Freeze the globe** immediately (`isGlobeFrozen = true`) so the photo's home slot stays locked in place.

     2. **Capture the exact screen rectangle** (`getBoundingClientRect()`) of the clicked/held tile on the globe.

     3. **Hide the source tile** on the globe (`opacity: 0; pointer-events: none;`) so there is no duplicate behind the flying image.

     4. **Fly from Globe → Center:** Mount the shared-element flying frame at the exact captured coordinates using the **already-cached globe thumbnail (`w-400`)** so there is **zero loading delay or blank flash**, and smoothly animate it to the centered, uncropped expanded frame (`420ms`, `cubic-bezier(0.22, 1, 0.36, 1)`).

     5. **Seamless Hi-Res Upgrade:** Layer the high-resolution image (`w-1400`) directly over the thumbnail inside the same frame and crossfade it in (`opacity: 0 → 1`) once loaded (already prefetched on hover).

     6. **Scrim & Metadata:** Simultaneously fade in the theme-adaptive frosted backdrop (`color-mix(in srgb, var(--bg-canvas) 88%, transparent)`) and slide/fade in the title, chapter badge, year, and caption after a `100ms` stagger.

2. **Smooth Return & Spin Resume (Close):**

   * When the user releases hold, clicks the backdrop/close button, or presses `Escape`:

     1. Fade out the metadata HUD and frosted scrim (`220ms`).

     2. Re-measure the source tile's current `getBoundingClientRect()` (handles window resize cleanly).

     3. Animate the flying image **back to the exact globe slot** (`340ms`, `cubic-bezier(0.22, 1, 0.36, 1)`).

     4. On animation completion (`transitionend` + `380ms` safety fallback):

        * Unmount the flying overlay.

        * Reveal the source curved tile on the globe (`opacity` restored).

        * **Smoothly ramp the globe's spin velocity** from `0` back to ambient drift (`baseVelY`) over `~400ms` so it resumes spinning naturally without a sudden jerk.

## 2. Pre-Flight Context Ingestion

Read these files before editing:

1. `src/lib/components/public/GalleryGlobe.svelte`

2. `src/lib/components/public/GalleryInspectOverlay.svelte`

3. `src/routes/gallery/+page.svelte`

4. `src/lib/utils/media-format.ts`

## 3. Technical Architecture: FLIP Shared-Element Engine

### 3.1 Data Contract Between `GalleryGlobe` and `GalleryInspectOverlay`

Define a lightweight payload passed when expanding any tile:

```
export interface ExpandPayload {
  photo: GalleryPhoto;
  mode: 'hold' | 'lightbox';
  sourceRect: { left: number; top: number; width: number; height: number };
  thumbSrc: string;
  fullSrc: string;
  naturalAspect: number; // width / height, fallback 4 / 3
}

```

* **`GalleryGlobe.svelte`** exposes a helper `getTileRect(photoId: string)` that queries the tile's bound DOM element (`tileEls[idx].getBoundingClientRect()`).

* While `activePhotoId !== null`, `GalleryGlobe.svelte`:

  * Sets `isFrozen = true` (pauses `rotX` / `rotY` updates in `rAF`).

  * Applies `visibility: hidden` (or `opacity: 0`) to the tile matching `activePhotoId`.

### 3.2 FLIP Math (First → Last → Invert → Play)

Inside `GalleryInspectOverlay.svelte` (upgraded to handle **both** `hold` and `lightbox` modes seamlessly):

1. **Compute Target Rect (`Last`):**
   Fit `naturalAspect` inside the safe viewport stage (`maxW = Math.min(window.innerWidth * 0.88, 1120)`, `maxH = window.innerHeight * 0.74`):

   ```
   let targetW = maxW;
   let targetH = targetW / naturalAspect;
   if (targetH > maxH) {
     targetH = maxH;
     targetW = targetH * naturalAspect;
   }
   const targetLeft = (window.innerWidth - targetW) / 2;
   const targetTop = (window.innerHeight - targetH) / 2 - 16; // room for caption below
   
   ```

2. **Compute Inverted Transform (`Invert`):**

   ```
   const dx = sourceRect.left + sourceRect.width / 2 - (targetLeft + targetW / 2);
   const dy = sourceRect.top + sourceRect.height / 2 - (targetTop + targetH / 2);
   const sx = Math.max(0.05, sourceRect.width / targetW);
   const sy = Math.max(0.05, sourceRect.height / targetH);
   const invertedTransform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
   
   ```

3. **State Machine (`phase`):**

   * `'mounting'` — Flying frame is rendered at `targetLeft/targetTop/targetW/targetH` with `transform: invertedTransform` and `transition: none`.

   * `'open'` — On the next `requestAnimationFrame` (double `rAF` for Safari reliability), switch to `transform: translate3d(0, 0, 0) scale(1, 1)` with `transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1)`.

   * `'closing'` — Fade out scrim/HUD and animate `transform` back to `invertedTransform` (`340ms cubic-bezier(0.22, 1, 0.36, 1)`).

   * On `transitionend` (or `380ms` timeout fallback), invoke `onClosed()` so `GalleryGlobe` reveals the tile and smoothly ramps rotation back up.

### 3.3 Zero-Flash Dual-Layer Image

Inside the flying frame (`position: relative; width: 100%; height: 100%; overflow: hidden;`):

```
<!-- Layer 1: Instant cached thumbnail from the globe (always visible immediately) -->
<img
  src={payload.thumbSrc}
  alt={payload.photo.title}
  class="absolute inset-0 w-full h-full object-contain select-none pointer-events-none"
/>

<!-- Layer 2: High-res image crossfades in silently once loaded -->
{#if payload.fullSrc !== payload.thumbSrc}
  <img
    src={payload.fullSrc}
    alt=""
    aria-hidden="true"
    onload={() => (fullLoaded = true)}
    class="absolute inset-0 w-full h-full object-contain select-none pointer-events-none transition-opacity duration-300"
    class:opacity-100={fullLoaded}
    class:opacity-0={!fullLoaded}
  />
{/if}

```

### 3.4 Edge Cases & Polish

* **Keyboard Navigation (`←` / `→`) in Lightbox Mode:**

  * Allow switching to the previous/next photo while expanded.

  * When closing after navigating to a different photo: call `getTileRect(currentPhoto.id)`. If that photo is visible on the front hemisphere of the globe, fly back to *its* slot; if it is on the back hemisphere (or not on the sphere), perform a clean scale-down + fade-out (`scale(0.92)`, `opacity: 0`, `220ms`) and resume globe spin.

* **Smooth Spin Ramp-Up:**

  * Track a `spinFactor` (`0 → 1`) in `GalleryGlobe.svelte`. When `isFrozen` flips from `true` to `false`, reset `spinFactor = 0` and lerp `spinFactor += (1 - spinFactor) * 0.06` each `rAF` frame so the globe glides back into motion.

* **Reduced Motion (`prefers-reduced-motion: reduce`):**

  * Bypass the FLIP transform flight and use a simple `150ms` opacity fade in/out.

## 4. Phased Execution Plan

### Phase 1 — `src/lib/components/public/GalleryGlobe.svelte`

1. Add `activePhotoId: string | null` prop (or internal state synced with parent) and `isFrozen` pause logic.

2. Hide the tile matching `activePhotoId` (`opacity: 0; pointer-events: none;`) while it is expanded.

3. Capture `tileEl.getBoundingClientRect()`, `thumbSrc`, `fullSrc`, and `naturalAspect` on both **Hold-to-Inspect** and **Quick Click**, and emit `onExpand(payload)`.

4. Expose `getTileRect(photoId: string)` (via component export or callback ref) so closing can re-measure the exact return position.

5. Add smooth `spinFactor` ramp-up when unfreezing so the globe glides back into rotation.

### Phase 2 — `src/lib/components/public/GalleryInspectOverlay.svelte`

1. Upgrade the overlay to support both `mode: 'hold'` (closes on `pointerup`) and `mode: 'lightbox'` (closes on backdrop click, Close button, or `Escape`, with `←`/`→` navigation).

2. Implement the **FLIP** `mounting` → `open` → `closing` transition lifecycle using GPU-only `transform: translate3d(...) scale(...)`.

3. Implement the **Zero-Flash Dual-Layer Image** (cached `thumbSrc` immediately + silent `fullSrc` crossfade).

4. Adapt scrim, frame border, and typography to `var(--bg-canvas)`, `var(--bg-surface)`, and `var(--ieee-navy)` / `var(--ieee-ink)` for instant Light & Dark mode parity.

### Phase 3 — `src/routes/gallery/+page.svelte`

1. Route both **Hold** and **Click** events from `GalleryGlobe` into the unified FLIP `GalleryInspectOverlay` (removing the jarring native `<dialog>` pop-in for globe clicks, while keeping it or reusing the same overlay for Archive Grid clicks).

2. Pass `activePhotoId` back down to `GalleryGlobe` so the source tile hides during flight and reveals + resumes spinning on `onClosed`.

## 5. Verification Checklist

Run:

```
npm run check
npm run build

```

Visual & Interaction QA:

* \[ \] **Globe → Center Flight:** Clicking or holding any front-hemisphere photo visibly lifts it from its exact position on the globe and smoothly expands it to the center with zero loading flash.

* \[ \] **No Duplicate Tile:** The source tile on the globe disappears while the photo is expanded.

* \[ \] **Center → Globe Return:** Closing the lightbox or releasing hold flies the photo smoothly back into its exact slot on the globe.

* \[ \] **Smooth Spin Resume:** The globe stays paused while inspecting and glides smoothly back into rotation the moment the photo lands.

* \[ \] **Light & Dark Mode:** Frosted scrim, frame, and text adapt cleanly in both themes.

* \[ \] **Reduced Motion:** With `prefers-reduced-motion: reduce`, expansion/closing uses a clean opacity fade with no flying motion.