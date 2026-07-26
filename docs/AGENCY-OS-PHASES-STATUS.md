# High Level Agency OS — Phases Status

Last updated: 2026-07-26

Stack (unchanged): NestJS API · Next.js web · Prisma/PostgreSQL · Redis · Socket.IO · MinIO · JWT/RBAC · multi-tenant (`tenantId` + RLS).

Demo login (tenant slug `acme`, password `password`):

| Role   | Email                    |
| ------ | ------------------------ |
| Owner  | `owner@highlevel.local`  |
| Staff  | `staff@highlevel.local`  |
| Client | `client@highlevel.local` |

---

## Completed (Phases 1–16)

### Phase 1 — Calendar ✅

- Unified calendar: personal / team / project / milestones
- Capacity, conflicts, leave
- Google / Outlook sync stubs
- Web: `/app/calendar`

### Phase 2 — Briefs ✅

- 6 templates (Social, Branding, Website, Packaging, Photography, Video)
- Submit → review → accept → auto project + tasks
- Web: `/app/briefs`

### Phase 3 — Advanced Tasks ✅

- estimatedHours, watchers, attachments, recurrence
- Bulk move / duplicate / archive
- Views: Kanban / List / Calendar / Timeline
- Web: `/app/tasks`

### Phase 4 — Approvals ✅

- Multi-stage `ApprovalStage` workflow + history + audit
- Clients gated to `CLIENT_REVIEW` only
- Web: `/app/approvals`

### Phase 5 — Annotations ✅

- PIN / DRAW / TIMESTAMP / PAGE
- Version compare
- Markup in `ReviewPanel` (`annotation-markup.tsx`)
- Migration: `20260725280000_annotation_markup`

### Phase 6 — Social Media Studio ✅

- Pipeline DnD, month/week calendar, THREADS
- Campaigns, exports (JSON / CSV / Excel / PDF stubs)
- Web: `/app/content-calendar` (nav: “Social Studio”)
- Migration: `20260725290000_social_media_studio`

### Phase 7 — Help Desk / Ticketing ✅

- Categories: BUG / REVISION / BILLING / URGENT / GENERAL
- Statuses incl. ASSIGNED; CRITICAL priority; SLA; escalate
- Convert → task; `TicketEvent` + audit
- Web: `/app/support` (nav: “Help Desk”)
- Migration: `20260725300000_helpdesk_ticketing`

### Phase 8 — Notification Center ✅

- Channels: IN_APP / EMAIL (+ Slack / WhatsApp stubs)
- Prefs + topics; daily / weekly digests
- Realtime socket; unread badge in topbar
- Hooks: task assign/deadline/comments (+ approvals/tickets/invoices)
- Web: `/app/notifications`
- Migration: `20260725310000_notification_center`

### Phase 9 — Client Portal ✅

- API: `GET /portal/summary` (briefs, approvals, tickets, invoices/payment, meetings, messages, content, reports)
- Client scoping on invoices, reports, messaging, approvals inbox, briefs
- Web hub: `/app/portal` (client home)
- Seed: `client@highlevel.local` → Northwind + demo invoices / meeting / conversation / report
- Module: `apps/api/src/modules/portal`
- Seed helper: `seed-tenant-portal.ts`

### Phase 10 — Reporting ✅

- Types: `CLIENT_WEEKLY`, `DELIVERY_PERFORMANCE`, `INTERNAL_WORKLOAD`, `FINANCE_SNAPSHOT`
- API: meta, summary (`from`/`to`), generate (JSON / PPTX / CSV), download
- Schedules CRUD + run-now + run-due stub
- Web: `/app/reports` (period, types, schedules, workload, download)
- Seed: `seed-tenant-reports.ts` (3 schedules + delivery report)
- Clients: weekly + delivery only (no schedule management)

### Phase 11 — Finance ✅

- API: `GET /finance/summary` (AR, aging, top clients), client statements, sync-overdue
- Invoices: get / send / void / mark paid (method + reference note)
- Web: `/app/finance` (settings billing redirects here)
- Seed: past-due invoice auto-marks `OVERDUE`
- Module: `apps/api/src/modules/finance`
- AM: `FINANCE_READ` + `INVOICE_WRITE`

### Phase 12 — File Manager ✅

- API `/files`: summary, folders, list/search, upload (MinIO), download URL, versions, share stub, delete
- Client-scoped via `FILE_READ` / `FILE_WRITE` (not CRM-only)
- Web: `/app/files` (folder browser, upload, download, new version)
- Seed: `seed-tenant-files.ts` (brand / brief / contract demos on Northwind)
- Module: `apps/api/src/modules/files`
- Nav: owner / staff / client

### Phase 13 — Global Search ✅

- API: `GET /search`, `GET /search/meta`
- Entities: clients, projects, tasks, briefs, deliverables, tickets, invoices, files, content, users
- Client-scoped (no clients/people leakage)
- Command palette (⌘K) wired to live search + full results page
- Web: `/app/search`
- Module: `apps/api/src/modules/search`

### Phase 14 — Activity Timeline ✅

- API: `GET /activity/timeline`, `/activity/summary`, `/activity/meta`
- Aggregates CRM activities + approval events + ticket events + audit (staff)
- Filters: client, source, date range; client-scoped
- Web: `/app/activity`
- Seed: `seed-tenant-activity.ts`
- Module: `apps/api/src/modules/activity`

### Phase 15 — Branding Studio ✅

- Model: `ClientBrandKit` (colors, typography, guidelines, checklist, status)
- Folders: `PACKAGING`, `PRINT` added to file manager
- API `/branding`: meta, summary, kits CRUD, checklist, submit-review, assets, approvals, annotations
- Web: `/app/branding`
- Seed: `seed-tenant-branding.ts`
- Module: `apps/api/src/modules/branding`
- Migration: `20260726010000_branding_studio`

### Phase 16 — Website Studio ✅

- Model: `WebsiteWorkspace` (pages, sitemap, wireframes, UI, development, QA, deployment, hosting, domain, CMS, SEO)
- Bug tracking via Help Desk tickets (`BUG` / website subjects)
- API `/websites`: meta, summary, workspaces CRUD, bugs
- Web: `/app/websites`
- Seed: `seed-tenant-websites.ts`
- Module: `apps/api/src/modules/websites`
- Migration: `20260726020000_website_studio`

---

## Remaining

All planned Agency OS phases (1–16) are complete.

---

## Key routes (web)

| Area            | Path                    |
| --------------- | ----------------------- |
| Client portal   | `/app/portal`           |
| Calendar        | `/app/calendar`         |
| Briefs          | `/app/briefs`           |
| Tasks           | `/app/tasks`            |
| Approvals       | `/app/approvals`        |
| Social Studio   | `/app/content-calendar` |
| Help Desk       | `/app/support`          |
| Notifications   | `/app/notifications`    |
| Reports         | `/app/reports`          |
| Finance         | `/app/finance`          |
| Files           | `/app/files`            |
| Search          | `/app/search`           |
| Activity        | `/app/activity`         |
| Branding Studio | `/app/branding`         |
| Website Studio  | `/app/websites`         |

---

## Key API modules added/extended

- `calendar`, `briefs`, `projects`/`tasks`, `approvals`, `content`
- `tickets`, `notifications`, `portal`, `reports`, `finance`, `invoices`, `files`, `search`, `activity`, `branding`, `websites`
- Storage / MinIO still at `storage` (used by file manager uploads)

---

## Seed entrypoints (`packages/database`)

- `seed-tenant-calendar.ts`
- `seed-tenant-briefs.ts`
- `seed-tenant-approvals.ts`
- `seed-tenant-annotations.ts`
- `seed-tenant-social.ts`
- `seed-tenant-tickets.ts`
- `seed-tenant-notifications.ts`
- `seed-tenant-portal.ts`
- `seed-tenant-reports.ts`
- `seed-tenant-files.ts`
- `seed-tenant-activity.ts`
- `seed-tenant-branding.ts`
- `seed-tenant-websites.ts`

Run: `pnpm --filter @hl/database exec prisma db seed` (with `DATABASE_URL` set).

---

## Notes

- Org boundary: `Tenant` / `tenantId`
- Permissions: `@hl/auth`; services use `TenantContextService.runWithContext`
- Client privacy helper: `apps/api/src/modules/projects/application/client-privacy.ts` (`isExternalClient`, `resolveExternalClientId`, `sanitizeForClient`)
- API dev: `pnpm --filter @hl/api dev`
- Avoid shell `$UID` (zsh reserved); use another var name when scripting
