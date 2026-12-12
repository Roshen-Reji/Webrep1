=
## 1. Visual & Tactile Anatomy (1:1 Reference Parity)

Adapted cleanly to IEEE SB CE KGR's light-first `#FAFBFD` / `#00629B` design system (with dark-mode parity) and zero AI-template bloat:

- **Editorial Header:** Centered tight-tracked sans-serif headline (`clamp(2.25rem, 5.5vw, 4rem)`, `font-weight: 600`, `letter-spacing: -0.035em`, `line-height: 1.06`) — *"Every IEEE event, organized."* — paired with a muted 2-line subheadline (`max-width: 440px`).
- **Center-Locked Top Pill Ribbon:** Single-row horizontal loop where the active event sits dead-center inside an elevated white capsule (`rounded-full`, `1px` hairline border, soft dual shadow). Flanking items sit naked (icon + label) and step down progressively in scale and opacity until a left/right CSS gradient mask dissolves them into the canvas.
- **Live Progress Sweep Inside Active Pill:** A subtle translucent fill (`#EBF5FB` in light / `rgba(56, 163, 224, 0.16)` in dark) sweeps left-to-right behind the active pill's icon and label over `6000ms` via `transform: scaleX(progress)`, signaling auto-advance and resetting immediately on click, swipe, or key press.
- **Depth-of-Field Hardware-Framed Event Stage:** Directly beneath the ribbon sits a sharp, centered vertical card (`rounded-[38px]`) with a subtle metallic hairline bezel and a compact top status capsule, flanked symmetrically behind by blurred, scaled-down (`scale(0.86)`, `blur(7px)`, `opacity: 0.46`) adjacent event cards peeking from the left and right edges.

---

## 2. Files to Create & Modify

Preserve all existing backend/ISR behavior (`src/lib/server/db/schema.ts`, `BlurImage.svelte`, `.ics` endpoint, Vercel ISR bypass token). **Zero new npm packages required.**

```text
src/
├── lib/
│   ├── utils/
│   │   └── society-glyphs.ts                    # NEW: Maps society codes (CS, WIE, RAS, PES, SB...) to Lucide icon + tint
│   └── components/
│       └── public/
│           ├── WabiEventsShowcase.svelte        # NEW: Master state controller (virtualIndex, drag physics, rAF timer, keyboard)
│           ├── WabiEventRibbon.svelte           # NEW: Center-locked infinite pill wheel + edge mask + active progress fill
│           └── WabiEventStage.svelte            # NEW: 3-depth hardware-framed card deck + touch swipe + blurred flanks
└── routes/
    └── events/
        ├── +page.server.ts                      # UPDATE: Partition upcomingEvents vs pastEvents, compute showcaseEvents + showcaseMode
        └── +page.svelte                         # UPDATE: Mount WabiEventsShowcase as hero + All Events Archive with flip grid below
```

---

## 3. Exact Component & State Machine Specification

### A. Server Data Contract (`src/routes/events/+page.server.ts`)
- Keep existing Vercel ISR configuration untouched (`export const config = { isr: { ... } }`).
- Query all `events` where `approvalStatus = 'approved'` (or `status = 'published'`), joined with `society` and `tags`.
- Partition on the server using a single `now = new Date()`:
  - `upcomingEvents`: `startDate >= now`, sorted **ascending** (soonest first).
  - `pastEvents`: `startDate < now`, sorted **descending** (most recent first).
- Build `showcaseEvents` (max 10 items) and `showcaseMode`:
  - If `upcomingEvents.length > 0` → `showcaseEvents = upcomingEvents.slice(0, 10)`, `showcaseMode = 'upcoming'`.
  - If `upcomingEvents.length === 0` → `showcaseEvents = pastEvents.filter(e => e.isFeatured).concat(pastEvents.filter(e => !e.isFeatured)).slice(0, 8)`, `showcaseMode = 'recent'`.
  - **Zero Empty-State Rule:** Only render a minimal IEEE callout + Join IEEE CTA if the entire database has `0` approved events.

---

### B. Master State Controller (`WabiEventsShowcase.svelte`)
Use Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`) exclusively. Both `WabiEventRibbon` and `WabiEventStage` bind to the **exact same `virtualIndex` and `dragOffsetX`**, keeping them locked in 1:1 motion.

- **Core Reactive State:**
  - `virtualIndex = $state(0)` — Unbounded integer. Next increments `virtualIndex += 1`; previous decrements `virtualIndex -= 1`; clicking a visible pill or flank at relative offset `d` sets `virtualIndex += d`.
  - `activeIndex = $derived(((virtualIndex % n) + n) % n)` where `n = events.length`.
  - `dragOffsetX = $state(0)` & `isDragging = $state(false)` — Live horizontal pixel offset during touch/mouse swipe.
  - `progress = $state(0)` (`0..1`) — Driven by `requestAnimationFrame` delta timestamp over `AUTO_MS = 6000`.
  - `isPaused = $state(false)` — True when hovered (`onpointerenter`), dragging, focused inside (`onfocusin`), tab hidden (`document.visibilityState !== 'visible'`), scrolled off-screen (`IntersectionObserver`), manually paused, or `prefers-reduced-motion: reduce`.
  - Keyboard support: `ArrowLeft` (`virtualIndex -= 1`) and `ArrowRight` (`virtualIndex += 1`) when focused inside the showcase.

- **Event Count Edge-Case Matrix:**

| `events.length` | Ribbon Behavior | Stage Behavior | Auto-Advance |
| :--- | :--- | :--- | :--- |
| **`0`** | Hidden | Clean IEEE callout card ("Next event announcing soon" + Join IEEE CTA) | Off |
| **`1`** | Single centered active pill (`offsets = [0]`), no mask fade | Single centered sharp card (`offsets = [0]`), no drag | Off |
| **`2` or `3`** | Finite centered strip (no duplicate clones visible simultaneously), wraps via buttons/timer | Centered card + real adjacent neighbor(s) only | On (wraps smoothly) |
| **`>= 4`** | Full **9-slot infinite loop** (`offsets = [-4, -3, -2, -1, 0, 1, 2, 3, 4]`) | Full **5-slot infinite depth deck** (`offsets = [-2, -1, 0, 1, 2]`) | On (infinite) |

---

### C. Top Pill Ribbon (`WabiEventRibbon.svelte`)
- **Container:** `relative w-full h-[76px] md:h-[84px] overflow-hidden select-none` with CSS edge mask:
  ```css
  mask-image: linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%);
  -webkit-mask-image: linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%);
  ```
- **Slot Keying & Smooth Infinite Translation:**
  - Compute slots from `offsets` where `slotVirtual = virtualIndex + offset` and `event = events[((slotVirtual % n) + n) % n]`.
  - **MUST key `{#each}` by `slot.slotVirtual`** (never `event.id`) so DOM nodes glide smoothly into their new slots via `transition: transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease` (set `transition: none` while `isDragging` is true).
- **Collision-Free Geometry:**
  - Base slot pitch: `192px` desktop / `156px` mobile.
  - Active pill width: `max-w-[230px]` desktop / `max-w-[196px]` mobile (`px-5 h-[54px] md:h-[58px]`).
  - Outward clearance for non-zero offsets: `extraPush = offset === 0 ? 0 : Math.sign(offset) * 24`.
  - Horizontal position from center: `x = offset * pitch + extraPush + dragOffsetX * 0.42`.
- **Optical Depth Falloff by `Math.abs(offset)`:**
  - `0` (Active): White elevated pill (`bg-white dark:bg-[#0D1B2E] border border-slate-200 dark:border-slate-700 rounded-full shadow-[0_6px_24px_-6px_rgba(11,31,58,0.10),0_1px_3px_rgba(11,31,58,0.06)]`), `scale(1)`, `opacity: 1`, `z-20`.
  - `1`: Naked button, `scale(0.93)`, `opacity: 0.90`, `z-10`.
  - `2`: `scale(0.87)`, `opacity: 0.58`.
  - `3`: `scale(0.82)`, `opacity: 0.32`.
  - `4`: `scale(0.78)`, `opacity: 0.12`.
- **Built-In Progress Bar (Inside `offset === 0` Pill Only):**
  ```svelte
  <span
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 origin-left bg-[#EBF5FB] dark:bg-[#38A3E0]/20"
    style:transform="scaleX({progress})"
  ></span>
  ```
  Render the society mini-icon badge (`24x24` tinted rounded badge from `society-glyphs.ts`) and truncated event title (`max-w-[150px] truncate font-medium`) in a `relative z-10 flex items-center gap-2.5` wrapper above it.

---

### D. Hardware-Framed Depth-of-Field Stage (`WabiEventStage.svelte`)
- **Container:** `relative w-full h-[540px] md:h-[600px] overflow-x-clip flex items-center justify-center touch-pan-y` (`touch-pan-y` preserves native vertical scrolling on mobile).
- **5-Slot Depth Deck (`offsets = [-2, -1, 0, 1, 2]`, keyed by `slot.slotVirtual`):**
  - **`offset === 0` (Active Center Card):**
    - `w-[min(84vw,350px)] md:w-[396px] h-[500px] md:h-[550px]`
    - `transform: translate3d(calc(-50% + ${dragOffsetX}px), 0, 0) scale(1)`
    - `filter: blur(0px)`, `opacity: 1`, `z-index: 20`.
  - **`Math.abs(offset) === 1` (Blurred Clickable Flanks):**
    - `x = offset * (isMobile ? 195 : 255) + dragOffsetX * 0.72`
    - `transform: translate3d(calc(-50% + ${x}px), 24px, 0) scale(0.86)`
    - `filter: blur(7px)` (disabled under `prefers-reduced-motion`), `opacity: 0.46`, `z-index: 10`, `cursor: pointer`.
    - Clicking calls `onSelectOffset(offset)`. All internal links/buttons on `offset !== 0` cards MUST have `pointer-events-none` and `tabindex="-1"`.
  - **`Math.abs(offset) === 2` (Offstage Mist Buffer):**
    - `x = offset * (isMobile ? 310 : 410) + dragOffsetX * 0.5`
    - `transform: translate3d(calc(-50% + ${x}px), 44px, 0) scale(0.74)`
    - `filter: blur(12px)`, `opacity: 0`, `z-index: 5`, `pointer-events: none`.
- **Tactile Card Interior:**
  1. **Outer Bezel:** `rounded-[38px] p-[9px] bg-gradient-to-b from-slate-100 via-white to-slate-200/80 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border border-slate-300/80 dark:border-slate-700 shadow-[0_28px_64px_-20px_rgba(11,31,58,0.16),0_4px_16px_-4px_rgba(11,31,58,0.06)]`.
  2. **Inner Viewport:** `rounded-[30px] bg-white dark:bg-[#0D1B2E] border border-slate-200/70 dark:border-slate-800 h-full flex flex-col overflow-hidden`.
  3. **Top Functional Status Capsule:** Centered pill (`mt-3 mx-auto px-3.5 py-1 rounded-full bg-[#0B1F3A] dark:bg-slate-800 text-white text-[11px] font-mono tracking-wider flex items-center gap-2`) with a pulsing `#38A3E0` dot + `{society.shortCode} · {shortDate}`.
  4. **Poster Media:** `px-4 pt-3` container with `aspect-[16/10] rounded-[18px] overflow-hidden` rendering `BlurImage.svelte` (ImageKit URL, zero Vercel Image Optimization). Apply `style:view-transition-name={offset === 0 ? \`event-poster-\${event.slug}\` : undefined}`.
  5. **Event Body:** Society badge + status chip (`Upcoming` / `Completed`), `h2` title (`line-clamp-2 text-[1.2rem] font-semibold tracking-tight`), Date/Time + Venue rows with `lucide-svelte` icons, and concise 2-line summary.
  6. **Pinned Bottom Action Bar (`mt-auto px-4 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2`):**
     - Primary button (`flex-1 rounded-full bg-[#00629B] hover:bg-[#004B7A] text-white font-medium py-2.5 text-sm active:scale-[0.97] transition`): **Register Now** (external link if upcoming & `registrationUrl` set) OR **View Details** (`/events/${event.slug}`).
     - Secondary buttons: **Details →** (if Register is primary) + **Calendar `.ics`** icon button (`/events/${event.slug}/calendar.ics`).
- **Touch Swipe & Pointer Physics:**
  - Track `startX`, `startY`, `startTime`, `axisLock: 'none' | 'x' | 'y'`, and `hasDragged`.
  - On `pointermove`: if `axisLock === 'none'` and movement exceeds `10px`, lock `'x'` if `|dx| > |dy| * 1.2` else `'y'`.
  - On `pointerup` / `pointercancel`: if locked `'x'`, compute velocity `vx = dx / Math.max(dt, 1)`. Commit `virtualIndex += (dx < 0 ? 1 : -1)` when `Math.abs(dx) > 55 || Math.abs(vx) > 0.35`, then reset `dragOffsetX = 0` and `progress = 0`.
  - **Click-vs-Drag Guard:** If `hasDragged` was true, call `e.preventDefault()` on the bubble `click` handler so releasing a swipe never triggers navigation.
- **Desktop & Accessibility Controls:**
  - Subtle circular `<` / `>` arrow buttons flanking the stage on desktop (`hidden md:flex`), plus a minimal monospace status strip below the stage (`02 / 06` + subtle Play/Pause button).

---

## 4. Full `/events` Page Flow (`src/routes/events/+page.svelte`)

1. **Top Hero — `<WabiEventsShowcase />`:** Clean `#FAFBFD` / `#07111F` canvas, full-bleed focus with zero clutter.
2. **Divider — `<AsciiFrame label="ALL EVENTS ARCHIVE" />`:** Crisp editorial transition (`+---[ ALL EVENTS ARCHIVE ]---+`).
3. **Archive Section:** Preserves URL-synced filter bar (`?status=all|upcoming|past&society=...&year=...`), search input, and `svelte/animate` `flip` card grid for full branch history and SEO crawlability.

---

## 5. Seven Zero-Mistake Guardrails

1. **Never duplicate `view-transition-name`:** Only set `view-transition-name: event-poster-${event.slug}` on the active center card (`offset === 0`). Namespace archive cards below (`archive-poster-${event.slug}`) so View Transitions never abort.
2. **Never key virtual slots by `event.id`:** Always key `{#each}` in both `WabiEventRibbon` and `WabiEventStage` by `slot.slotVirtual`.
3. **Zero layout shift (`CLS = 0`):** Give both ribbon (`h-[76px] md:h-[84px]`) and stage (`h-[540px] md:h-[600px]`) explicit fixed heights and render posters inside locked aspect-ratio `BlurImage.svelte` containers.
4. **Zero extra libraries:** No GSAP, Framer Motion, Swiper, or Embla—implement in pure Svelte 5 runes + CSS transforms.
5. **Preserve Mobile Vertical Scrolling:** Always apply `touch-pan-y` on the swipe stage and lock horizontal dragging strictly after `|dx| > |dy| * 1.2`.
6. **GPU Hygiene on Mobile:** Cap `filter: blur()` at `7px` on `±1` flanks only, promote with `will-change: transform, opacity`, and strip `blur()` under `@media (prefers-reduced-motion: reduce)`.
7. **Zero Backend/ISR Regression:** Keep `export const config = { isr: ... }` in `src/routes/events/+page.server.ts`, keep ImageKit URLs untouched, and keep `.ics` and `/events/[slug]` routes intact.

---

## 6. Verification Gate

1. Run `npm run check` and `npm run build` — zero errors or warnings.
2. Verify `/events` in the browser at **mobile (`390x844`)** and **desktop (`1440x900`)** in both light and dark modes:
   - Active pill stays dead-center with smooth left-to-right progress fill and pauses on hover/touch.
   - Clicking a flanking pill OR a blurred flanking card smoothly syncs both ribbon and stage.
   - Horizontal swipe on `390x844` tracks under the finger without breaking vertical page scroll, and blurred flank edges remain visible on left/right.
   - Test `events.length` edge cases (`0`, `1`, `2`, `5+` events) and confirm zero console errors, zero hydration warnings, and `CLS = 0`.