# feature.md — IEEE SB CE KGR Feature & Governance Specification (v2)

## 1. Legacy Parity & Bug Fixes (`ieee.ce-kgr.org` → New Platform)
Everything from `https://ieee.ce-kgr.org/` is preserved, while fixing every live defect:
- [x] **Verified Branch Identity:** IEEE SB CE KGR, College of Engineering Kidangoor, **Est. 2015**, Kidangoor South P.O., Kottayam - 686583, `sb.cek@ieee.org`. (Fixes the `2010` vs. `2015` conflict.)
- [x] **Prominent "Join IEEE" Flow:** Persistent **Join IEEE** button in the Navbar, Hero CTA, Mobile Drawer, and Footer—configurable in Site Settings (links to membership portal or opens a clean guided Join IEEE modal with steps & fees).
- [x] **Live Impact Counters (No `0+` Bugs):** Animated dot-matrix counters for **Members**, **Events**, **Awards**, and **Years Since 2015**, computed from approved DB records + configurable historical baselines.
- [x] **Events System:** Upcoming & Past events, **Online / Offline / Hybrid** filters with live counts, **Fee / Free** badges, Date/Time, Venue, Registration link, and `/events/[slug].ics` calendar export. Graceful fallback to latest completed events when no upcoming event is scheduled.
- [x] **Execom & Faculty Directory:** Year-wise archive (`/execom/[year]`) grouped by Faculty Advisors, Main SB, and Societies/Affinity Groups (CS, WIE, etc.).
- [x] **Achievements & Memory Lane:** Highlighted awards with clean structured stories (no raw markdown leakage) powering both `/achievements` and the interactive **Memory Lane** timeline on `/about`.
- [x] **Gallery Page (`/gallery`):** Full event photo gallery with lightbox, BlurHash placeholders, and society/year filters.
- [x] **IEEE Global Utility Strip & Footer:** Official links to `IEEE.org`, `IEEE Xplore`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Kerala Section`, `IEEE Region 10`, and `Student Benefits`.

---

## 2. Admin Dashboard (`/admin`) & Role-Based Access Control

### 5-Role Hierarchy
| Role | Capabilities |
| :--- | :--- |
| **`super_admin`** | Full system control: manage user accounts & roles, configure Site Settings (`Join IEEE` URL, baseline stats), create/edit/delete **Faculty**, and full CRUD on all tabs. |
| **`faculty`** | Branch Counselor / Faculty Advisor: Full access to the **Approval Queue** (Single & Batch Approve/Reject with Before/After diff view) and read-only oversight of all tabs. Receives email alerts via Resend. |
| **`webmaster`** | Full CRUD on Events, Members, Achievements, Gallery, Websites, and **Faculty Tab**. All non-faculty submissions go to the Faculty Approval Queue. |
| **`chair`** | Can create/edit Events, Members, Achievements, and Gallery (requires Faculty approval). |
| **`society_lead`** | Scoped CRUD for their assigned society (CS, WIE, etc.); requires Faculty approval. |

### Admin Modules (6 Tabs)
1. **Events Tab:** CRUD, Mode, Fee, Date/Time, Venue, Society, Tags, Registration URL, Poster upload (auto-compressed WebP → ImageKit).
2. **Members (Execom) Tab:** Full CRUD, bulk-add support for new term years, drag/order `sortOrder`, Social links, Portrait upload with BlurHash.
3. **Achievements Tab:** CRUD for branch & student awards, Year, Society, Summary, Full Story, Cover Image.
4. **Gallery Tab:** Upload and tag event highlight photos (supports multi-photo batch upload).
5. **Websites Tab:** Manage custom links, rewrites, and subdomains (`www.ieeecek.com/<slug>`).
6. **Faculty Tab:** Create, edit, and manage Faculty Advisors & Branch Counselor (`super_admin` and `webmaster` can create/update directly—exempt from approval queue).

---

## 3. Frictionless Faculty Approval Workflow
- **Non-Destructive Edits (`pending_patch`):** Editing an already-published event or member keeps the live version online while the proposed changes sit in `pending_patch`. Approving merges the patch atomically and triggers Vercel ISR revalidation.
- **One-Tap Batch Approvals:** Bulk actions (e.g., uploading a 25-member Execom or a 15-photo event gallery) are grouped into a single `approval_batch` so Faculty can review and approve everything in one click.
- **Email Notifications (Resend):** Whenever a student admin submits a new item or batch, Resend emails the Faculty Advisor with a concise summary and a direct link to the mobile-friendly `/admin/approvals` queue.
- **Audit Trail:** Every approval/rejection is logged in `approval_logs` with actor, timestamp, and optional `reviewNote`.

---

## 4. Websites Tab: 3-Mode Routing Engine
1. **`redirect` (Default — Smart Shortener):** Edge-cached (`s-maxage=300`) HTTP `307`/`308` redirect for registration forms, protected portals, and external websites (`ieeecek.com/register` → target).
2. **`rewrite` (Opt-In Subpath Proxy):** Masks the URL under `www.ieeecek.com/<slug>` for compatible microsites built with a matching base path. Includes a 1-click **"Test Compatibility"** pre-flight check in `/admin` that detects Cloudflare/CSP/`X-Frame-Options` blocks and automatically falls back to `redirect` if protected.
3. **`subdomain` (Catalog Mode):** Tracks standalone event apps hosted on custom subdomains (e.g., `hack.ieeecek.com`) via DNS CNAME with zero bandwidth load on the main site.
- **Guardrails:** Strict reserved-slug protection (`/admin`, `/events`, `/execom`, `/about`, `/achievements`, `/gallery`, `/api`) + lightweight async click counter.