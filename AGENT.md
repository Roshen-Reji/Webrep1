# AGENT.md — IEEE SB CE KGR Engineering & Architecture Blueprint (v2)

## 1. Mission & Core Identity
You are building the official, 24/7, zero-cost web platform for **IEEE Student Branch, College of Engineering Kidangoor (IEEE SB CE KGR)**, **Est. 2015**.
- **Design Philosophy:** Light-mode-first **IEEE Engineering Editorial + Tactile Hardware** (inspired by Swiss technical manuals, dot-matrix LED displays, and real campus photography)—never generic dark-mode AI templates.
- **Technical Bar:** Mobile-first, 60fps intuitive animations, zero layout shift (`0.00` CLS), 100% free tier on Vercel Hobby, and effortless annual handover.

---

## 2. Cohesive Tech Stack (100% Free, Zero Credit Card)
| Layer | Tool | Purpose |
| :--- | :--- | :--- |
| **Framework** | **Svelte 5 + SvelteKit 3** | Compiled fine-grained reactivity (`$state`, `$derived`), zero Virtual DOM, native Vercel ISR. |
| **Styling** | **Tailwind CSS v4** | Mobile-first design tokens, hairline `1px` engineering grids, light-first + optional dark mode. |
| **Motion & Graphics** | **Svelte 5 Native (`svelte/animate` `flip`, `svelte/transition`, `Spring`) + View Transitions API + CSS Scroll-Driven Animations + Custom 2D Canvas Dot-Matrix/ASCII Engine** | Expressive, tactile 60fps animations with zero heavy external physics engines fighting Svelte's compiler. |
| **Database & ORM** | **Neon Postgres + Drizzle ORM** | Serverless PostgreSQL (scales to zero, wakes in ms, **no 7-day pause**), SQL-first type safety. |
| **Auth & Roles** | **Better Auth** | Native Postgres sessions with 5 roles: `super_admin`, `faculty`, `webmaster`, `chair`, `society_lead`. |
| **Media & OG** | **ImageKit (Free: 3 GB / 20 GB mo)** | In-browser WebP compression before direct signed upload + BlurHash + URL-transformed OG posters (`?tr=w-1200,h-630,fo-auto`). |
| **Notifications** | **Resend (Free: 3,000 emails/mo)** | Automated email alerts to Faculty Advisors when new items or batches await approval. |
| **Hosting** | **Vercel Hobby** | Global CDN, Fluid Compute serverless functions, and on-demand ISR (`x-prerender-revalidate`). |

---

## 3. Non-Negotiable Free-Tier Guardrails
1. **Static-First, Revalidate on Approval:** Public routes (`/`, `/events`, `/execom`, `/achievements`, `/gallery`, `/about`) MUST use Vercel ISR. Never hit Neon Postgres on every public page load. Trigger targeted `x-prerender-revalidate` *only* when Faculty approves content or `super_admin` updates Faculty/Site Settings.
2. **Bypass Vercel's Image & Body Caps:**
   - **Never** proxy image uploads through SvelteKit serverless functions (4.5 MB cap).
   - **Never** use Vercel Image Optimization (5,000/mo cap).
   - Always compress images in the browser (`createImageBitmap` + Canvas → WebP, max `1600px`, ~150 KB) before direct signed upload to **ImageKit**.
3. **Zero-Bloat OG Images:** Do not bundle Satori/WASM fonts into serverless functions. Generate WhatsApp/LinkedIn OpenGraph cards directly via ImageKit URL transformations.
4. **60fps Mobile Animation Discipline:**
   - Animate only GPU-composited properties (`transform`, `opacity`, `clip-path`).
   - Pause all `<canvas>` dot-matrix `requestAnimationFrame` loops via `IntersectionObserver` when scrolled out of view, and cap DPR at `2`.
   - Always respect `prefers-reduced-motion: reduce`.

---

## 4. Governance & Coding Standards
- **Strict Faculty Approval:** Public queries MUST filter `WHERE approval_status = 'approved'`. Edits to already-published records MUST write to `pending_patch` (JSONB) so live pages never unpublish while waiting for Faculty review.
- **Faculty & Super Admin Rules:** `super_admin` and `webmaster` can create/manage the **Faculty Tab** directly (exempt from the approval queue to prevent circular deadlocks). All other content (`events`, `members`, `achievements`, `gallery`, `websites`) requires `faculty` approval.
- **Svelte 5 Idioms:** Use runes (`$state`, `$derived`, `$effect`, `$props`) exclusively. No legacy `export let` or `$:` syntax.
- **SEO & Feeds:** Auto-generate `/sitemap.xml`, `/robots.txt`, `/rss.xml`, `/events/[slug].ics`, and strict `Event` + `Organization` JSON-LD.