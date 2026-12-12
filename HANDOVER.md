# IEEE SB CE KGR — Operations & Handover Guide

**Official Portal:** `ieee.ce-kgr.org`  
**Organization:** IEEE Student Branch, College of Engineering Kidangoor (**Est. 2015** • Region 10 • India Council • Kerala Section • Kochi Hub)  
**Stack:** Svelte 5 (Runes) + SvelteKit (`@sveltejs/adapter-vercel`) + Tailwind CSS v4 + Neon Postgres + Drizzle ORM + Better Auth + ImageKit + Resend

---

## 1. Quick Start & Environment Setup

Copy `.env.example` to `.env` locally (or configure identical keys in **Vercel Project Settings → Environment Variables** for Production & Preview):

| Variable | Purpose | Notes |
| :--- | :--- | :--- |
| `DATABASE_URL` | Neon Postgres pooled connection string | Required for DB auth, Admin, and live content |
| `BETTER_AUTH_SECRET` | Session signing key (32+ random chars) | Required in production builds |
| `BETTER_AUTH_URL` | Public origin URL | `http://localhost:5173` locally, `https://ieee.ce-kgr.org` in production |
| `ISR_BYPASS_TOKEN` | Vercel On-Demand ISR revalidation token (`crypto.randomUUID()`) | Redeploy Vercel after rotating |
| `PUBLIC_IMAGEKIT_URL_ENDPOINT` | Client/server ImageKit URL base (`https://ik.imagekit.io/<id>`) | Direct WebP transforms & `?tr=w-1200,h-630,...` OG cards |
| `PUBLIC_IMAGEKIT_PUBLIC_KEY` | Public upload API key | Used by `ImageUploader.svelte` |
| `IMAGEKIT_PRIVATE_KEY` | Server-only upload HMAC key | Used by `POST /api/admin/upload-auth` |
| `RESEND_API_KEY` | Resend transactional email key | Sends faculty queue & decision notifications |
| `EMAIL_FROM` | Verified sender address | e.g. `IEEE SB CEK <noreply@ieee.ce-kgr.org>` |
| `SEED_SUPER_ADMIN_EMAIL` | Initial `super_admin` login email | Used once during `npm run db:seed` |
| `SEED_SUPER_ADMIN_PASSWORD` | Initial `super_admin` password (min 8 chars) | Rotate immediately after first login |

### Initial Database Bootstrap
```bash
npm install
npx drizzle-kit push
npm run db:seed
```

### Importing Legacy or Curated Content
1. Review or customize [`src/lib/server/db/legacy-content.json`](src/lib/server/db/legacy-content.json) (all inputs are schema-validated with Zod).
2. Validate offline first without touching Postgres:
   ```bash
   npm run db:migrate-legacy -- --dry-run
   ```
3. Run idempotent migration (or pass an external export file):
   ```bash
   npm run db:migrate-legacy
   # Or custom JSON manifest:
   npm run db:migrate-legacy -- --file=./path/to/export.json
   ```

---

## 2. Governance Model & 5-Role Permissions

All admin workspace routes under `/admin` and `/api/admin` enforce strict server-side role checks in `src/lib/server/auth.ts` and `Cache-Control: private, no-store` in `src/hooks.server.ts`:

| Role | Access Summary |
| :--- | :--- |
| **`super_admin`** | Full system control: `/admin/settings` (Join IEEE URL, baseline counters, email), account/role provisioning, direct Faculty management, and full CRUD/override approvals across all tabs. |
| **`faculty`** | Branch Counselor & Faculty Advisors: Primary approver on `/admin/approvals` (single and batch Approve/Reject with diff preview) and read-only visibility across content tabs. |
| **`webmaster`** | Full CRUD on Events, Members, Achievements, Gallery, Websites, and **Faculty Tab** (`/admin/faculty` is exempt from approval queue). Student content submissions still enter Faculty Approval Queue. |
| **`chair`** | Create/edit Events, Execom Members, Achievements, and Gallery across units (requires Faculty approval). |
| **`society_lead`** | Scoped CRUD limited to their `assignedSocietyId` (CS, WIE, PES, RAS, etc.); requires Faculty approval. |

### Non-Destructive Approval Workflow
- **New Submissions:** Saved as `pending_approval` and hidden from all public queries until approved.
- **Editing Published Items (`pending_patch`):** Live public records stay intact while proposed edits sit inside `pendingPatch` JSONB. Approvers inspect before/after diffs in `/admin/approvals` (`DiffViewer.svelte`).
- **One-Tap Batch Approvals (`approval_batches`):** Bulk Execom imports and multi-photo Gallery uploads share one batch ID so Faculty can approve all entries in a single tap.
- **Anti-Self-Approval Guardrail:** Server transactions in `src/lib/server/approvals.ts` forbid any admin from approving their own submission (`submittedById !== reviewedById`), log every decision to `approval_logs`, dispatch Vercel ISR revalidation (`x-prerender-revalidate`), and send Resend notifications.

---

## 3. Websites Routing Engine (`/<slug>` & `/<slug>/<rest>`)

Managed in `/admin/websites` (`src/lib/server/websites.ts` + `src/lib/server/website-router.ts`):

1. **`redirect` (Default — HTTP 307):** Edge-cached redirect (`Cache-Control: public, s-maxage=300, stale-while-revalidate=600`). Always use this for Google Forms, payment gateways, and third-party portals.
2. **`rewrite` (Opt-In Subpath Proxy):** Masks an external microsite under `ieee.ce-kgr.org/<slug>`. Before enabling `rewrite`, click **Run Pre-Flight Check** (`POST /api/admin/websites/preflight`) in `/admin/websites`:
   - Probes HTTP status, `cf-mitigated`, `X-Frame-Options`, strict CSP, root-relative asset paths (`src="/..."`), and blocks private/loopback SSRF targets.
   - Live proxy enforces a **4 MB** response limit, strips `set-cookie` and hop-by-hop headers, and automatically falls back to `307` redirect if the upstream blocks proxying.
3. **`subdomain` (Catalog Mode):** Tracks standalone event apps hosted on DNS CNAME subdomains (`hack.ieee.ce-kgr.org`) with zero serverless bandwidth load.
4. **Reserved Slug Protection:** Slugs colliding with core routes (`admin`, `api`, `auth`, `login`, `logout`, `events`, `execom`, `about`, `achievements`, `gallery`, `join`, `sitemap.xml`, `robots.txt`, `rss.xml`, etc.) are blocked by Zod validation and `/[slug]/+server.ts`.

---

## 4. Annual Execom Transition Playbook

Follow these steps each year when onboarding a new Executive Committee:

1. **Create New Term Year (`/admin/members`):**
   - Add the new term label (e.g. `2027-28`) and toggle it as the active current term once the outgoing AGM completes. Old terms (`2026-27`, `2025-26`, etc.) stay preserved automatically at `/execom/[year]`.
2. **Batch Upload Members:**
   - Use bulk member submission in `/admin/members` to group the new Execom roster into a single `approval_batch`, uploading square portraits (compressed client-side to WebP + BlurHash before direct ImageKit upload).
3. **Update Faculty Advisors (`/admin/faculty`):**
   - `super_admin` or `webmaster` updates Branch Counselor / Chapter Advisor profiles cleanly. Every Faculty change writes an audit entry and alerts `super_admin` via Resend.
4. **Rotate User Accounts (`/admin/settings`):**
   - Assign `webmaster`, `chair`, and `society_lead` accounts (`assignedSocietyId` set for chapter leads) to incoming office bearers, and revoke credentials for graduating administrators.
   - Store a clean handoff copy of `BETTER_AUTH_SECRET`, ImageKit access, Neon Postgres ownership, Vercel Team ownership, and IEEE Registrar / Domain DNS contacts securely in the branch password vault (never commit secrets to Git).

---

## 5. Free-Tier Architecture & Performance Guardrails

- **Zero Vercel Image Optimization:** All images upload client-side compressed (`<= 200 KB` WebP + BlurHash) directly from browser to ImageKit (`src/lib/utils/compress.ts`), keeping Vercel serverless payloads tiny.
- **Tactile UI Suite (`src/lib/components/tactile/`):** Includes `YutoriScrollbar.svelte` (desktop scrubbing + mobile 3px edge rail), `InteractiveHeadline.svelte` (locked-width letter-to-glyph morph), `UpcomingEventsDeck.svelte` (two-way synced Wabi-style snap deck), `FeaturedEventSpotlight.svelte`, `TeamShowcase.svelte` (Yutori editorial grid for Home Core & `/execom`), and `SocietyPyramid.svelte` (RealFood-style inverted pyramid + custom `dot_matrix` / `svg_blueprint` / `image` bands configurable per society in `/admin/settings`).
- **Static + ISR Caching:** Public routes (`/`, `/events`, `/societies`, `/execom`, `/achievements`, `/gallery`, `/about`, `/join`) use `export const config = createIsrConfig(3600)` so public pageviews hit edge cache (`$0` DB compute on read bursts), while `/admin` and `/api/admin` always return `Cache-Control: private, no-store`.
- **Interactive Motion Budgets:** Hero wave field (`DotMatrixCanvas.svelte`) pauses automatically off-screen via `IntersectionObserver`, honors `prefers-reduced-motion: reduce`, and uses fixed `aspect-ratio` containers in `BlurImage.svelte` for `0.00` CLS.

---

## 6. Routine Developer Verification Commands

```bash
# TypeScript + Svelte compiler verification
npm run check

# Offline migration schema check
npm run db:migrate-legacy -- --dry-run

# Production build (Vercel adapter packages natively in Linux/Vercel CI)
npm run build
```
