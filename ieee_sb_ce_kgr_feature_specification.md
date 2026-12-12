# feature.md — IEEE SB CE KGR Feature & Architecture Specification

## 1. Migration Parity Checklist (`ieee.ce-kgr.org` → New Platform)
Every existing section and piece of content from the legacy **IEEE SB CE KGR** (`https://ieee.ce-kgr.org/`) website is preserved and upgraded—nothing is dropped:

- [x] **Branch Identity:** IEEE SB CE KGR, College of Engineering Kidangoor, Est. 2010, Kidangoor South P.O., Kottayam - 686583, `sb.cek@ieee.org`.
- [x] **Hero & Mission:** "Advancing Technology for Humanity", Mission statement, dual CTAs (`Join IEEE` & `Explore Events`), and `Est. 2010` badge.
- [x] **Our Impact in Numbers:** Live/configurable counters for **Members**, **Events**, **Awards**, and **Years**.
- [x] **Events System:** Upcoming & Past events, **Online / Offline** mode filter with counts, **Fee / Free** badges (e.g., `Free`, `₹30`, `₹149.99`), Date, Time, Venue, Registration link, and Event Detail view.
- [x] **Execom (Team) Directory:** Year-wise Executive Committee archive (current + past terms) grouped by Main SB and Societies/Affinity Groups (CS, WIE, etc.).
- [x] **Achievements Showcase:** Highlighted awards (e.g., *WIE Scholarship Awardee 2025*, *Emerging Computer Society Student Branch Chapter Award 2024*) with summary cards and "Read Full Story" view.
- [x] **About & Memory Lane:** Mission, Vision, Branch history ("Joined by 200+ active student members"), and an interactive **Memory Lane** milestone timeline.
- [x] **Gallery & Contact:** Event photo highlights, "Find Us" campus location/map link, and direct contact info.
- [x] **IEEE Resources Footer:** Quick Links + official links to IEEE Global, IEEE Kerala Section, IEEE Xplore, IEEE Spectrum, and Student Benefits.

---

## 2. Public-Facing Features (Upgraded Technical Craft)

1. **Top IEEE Global Utility Strip:** Compact top bar (inspired by IEEE SB CEC) linking to `IEEE.org`, `IEEE Xplore`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Kerala Section`, and `IEEE Region 10`.
2. **Societies & Affinity Groups Hub:** Dedicated interactive cards for each active SBC/AG (Computer Society, WIE, etc.) showing chapter focus, active leads, and filtered events.
3. **Why IEEE? & Member Benefits:** Structured Bento grid highlighting IEEE eLearning Library, Scholarships/Grants, Travel Grants, Standards, and `@ieee.org` perks.
4. **Instant `⌘K` Command Palette (Desktop & Mobile Quick-Bar):** Sub-10ms client-side fuzzy search via **MiniSearch** across Events, Execom Members, Achievements, Societies, and Tags.
5. **One-Tap Calendar Export (`/events/[slug].ics`):** Dynamically generated RFC 5545 `.ics` file for every event so students can add workshops directly to Google/Apple Calendar.
6. **Dynamic Edge OpenGraph Posters (`/og/[slug]`):** Auto-generated 1200×630 branded posters via Satori for WhatsApp, Discord, and LinkedIn link previews.
7. **Machine-Readable SEO & Feeds:** Auto-generated `/sitemap.xml`, `/robots.txt`, `/rss.xml`, `/llms.txt`, and `Event` + `Organization` JSON-LD schema.

---

## 3. Admin Dashboard (`/admin`) & Role-Based Access Control

Built natively inside SvelteKit using **Better Auth** + **Neon Postgres** (zero third-party CMS lock-in).

### User Roles
| Role | Capabilities |
| :--- | :--- |
| **`faculty`** (Branch Counselor / Advisor) | Full access to the **Approval Queue** (Approve / Reject with notes) and direct management of the **Faculty Tab**. Can also view all admin records. |
| **`webmaster`** (Lead Admin) | Full CRUD on Events, Members, Achievements, Websites, Societies, Tags, and Faculty Tab. All non-faculty changes require Faculty approval before going live. |
| **`chair` / `society_lead`** | Can create/edit Events, Members, and Achievements (scoped to their society if `society_lead`). Submissions go to the Faculty Approval Queue. |

### Admin Modules (5 Core Tabs)
1. **Events Tab:** Create, edit, delete, and feature events. Fields: Title, Slug, Mode (`online` | `offline` | `hybrid`), Fee (`0` = Free, or INR amount), Date & Time, Venue, Society, Tags, Registration URL, Markdown content, and direct ImageKit poster upload.
2. **Members (Execom) Tab:** Full CRUD (Add, Edit, Delete, Reorder `sortOrder`), assign Term Year (`2026-27`, `2025-26`, etc.), Society, Role, Social links (LinkedIn, GitHub, Portfolio), and direct ImageKit portrait upload with automatic BlurHash.
3. **Achievements Tab:** Create, edit, and delete branch/student awards with Year, Category/Society, Summary, Full Story (Markdown), and Cover Image.
4. **Websites Tab (Rewrite & Redirect Engine):** Create and manage custom short paths (e.g., `ieeecek.com/newweb`) mapped to external event microsites, registration portals, or forms.
5. **Faculty Tab:** Manage Branch Counselor and Faculty Advisors (Name, Designation, Department, Photo, Email, Message). **Exempt from the approval queue**—updates publish immediately upon save.

---

## 4. Faculty Approval Workflow (Governance Engine)

To ensure institutional accuracy and official oversight, **everything created or modified by student admins (Events, Members, Achievements, Websites) requires Faculty approval before publishing.**

### Lifecycle States
- `draft` — Saved by admin; not yet submitted for review.
- `pending_approval` — Submitted by admin; visible in the **Faculty Approval Queue** (`/admin/approvals`).
- `approved` — Approved by a `faculty` user; **immediately published** to the public site and triggers Vercel On-Demand ISR (`x-prerender-revalidate`).
- `rejected` — Returned by Faculty with a mandatory `reviewNote` explaining what needs to be fixed. Admin can edit and resubmit.

### Technical Execution
- Public database queries strictly filter by `WHERE approval_status = 'approved'`.
- When an admin edits an *already approved* item, the system either marks it `pending_approval` (or stores a staged diff) until Faculty re-approves.
- Every approval/rejection is recorded in an immutable `approval_logs` audit table (`entityType`, `entityId`, `action`, `reviewerId`, `note`, `timestamp`).

---

## 5. Websites Tab: Smart Rewrite & Redirect Engine

Allows the IEEE branch to host standalone event microsites (on Vercel, Netlify, GitHub Pages, etc.) under the unified domain `www.ieeecek.com/<slug>`.

### Two Routing Modes per Entry
1. **`rewrite` Mode (Reverse Proxy / URL Masking):**
   - Visitor opens `https://www.ieeecek.com/hack26`.
   - SvelteKit's catch-all route (`src/routes/[slug]/[...rest]/+server.ts`) looks up `hack26` in Neon Postgres (edge-cached).
   - If `mode === 'rewrite'` and `approvalStatus === 'approved'`, the server fetches the target origin (`https://hack26-cek.vercel.app/...`), streams the response back with cleaned headers, and keeps `www.ieeecek.com/hack26` in the browser address bar.
2. **`redirect` Mode (Protected / External Sites):**
   - For target websites that enforce strict CSP, Cloudflare Bot Protection, `X-Frame-Options`, OAuth/cookies, or root-relative asset paths that break proxying, the admin selects `redirect` (or the system automatically falls back to `redirect` if the upstream returns `403`/`5xx` or anti-bot headers).
   - Issues a clean HTTP `307 Temporary Redirect` (or `308 Permanent Redirect`) to the destination URL.

### Built-in Guardrails
- **Reserved Slugs Protection:** Blocks admins from creating slugs that collide with core routes (`admin`, `events`, `execom`, `about`, `achievements`, `api`, `og`, `sitemap.xml`, `rss.xml`, `llms.txt`).
- **Click Counter:** Lightweight asynchronous click tracking per slug visible in the Websites tab.