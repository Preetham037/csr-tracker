# Nirmaan CSR Hub — Digitizing CSR Project Activity & Progress Tracking (Challenge 1)

An end-to-end, 100% open-source CSR project tracking, quotation collaboration, and donor-ready reporting platform built for **Nirmaan Organization** (*Hackathon Community for Communities 2026 — Challenge 1*).

## Problem Solved
Nirmaan's **Partnerships Team** (who interact with corporate donors via email/phone) and **Operations Team** (who do ground surveys, prepare quotations, manage available & ongoing projects, and execute village/school deliverables) previously coordinated through scattered emails, phone calls, and manual Excel spreadsheets (`Rural Devt - Dashboard`, `Rural Devt - Detailed Projects`, etc.).

**Nirmaan CSR Hub** unifies this into a single, role-secured web application:
1. **3 Role-Based Logins (Better Auth + RBAC)**:
   - **Admin** (`admin@nirmaan.org`): Privileged access — provision users/roles, reassign donors, delete records, bulk workbook import, view immutable audit logs.
   - **Partnership Team** (`partnership@nirmaan.org`): Log donor email/phone requirements, browse Operations' Available Projects pool, review ground quotations, convert donor-approved proposals into active single-donor projects, and export Donor-Ready Progress Reports (PDF/Excel).
   - **Operations Team** (`operations@nirmaan.org`): Curate Available (unallocated) Projects, respond to Partnership inquiries with itemized Ground Quotations, update MoU line items, monthly Gantt milestones (`Apr 25 – Mar 26`), field notes, and Blob Storage attachments.
2. **Faithful Replication + Enhancements of `Rural Devt - Detailed Projects` & `Rural Devt - Dashboard`**:
   - Pre-seeded with **498 real Nirmaan projects across all 7 verticals** (including all **38 Rural Development Village Adoption Program projects & 280 MoU line items**).
   - **Automated Formula Alert Engine**: Dynamically computes Nirmaan's exact Excel deadline rules (`RED - Alert - Line Item Didn't Start On Time`, `RED - Line Item Didn't End On Time`, `AMBER - Line Item Ending Today`, `Alert - Line Item About to Close`, `Line Item Completed`) and rolls up project RAG status.
   - **Interactive 12-Month Milestone Matrix**: Click any month cell on any MoU line item to record or edit planned/completed activities.
3. **Strict Single-Donor Allocation Rule**:
   - **One donor can support multiple projects** (e.g. ServiceNow, OpenText, Arcesium), **but each project is allocated to a single donor only** (`donor_id` relational constraint + API validation).
4. **Smart Nirmaan Spreadsheet Upload & Round-Trip Export**:
   - Drag-and-drop `.xlsx` upload (`Rural Devt - Dashboard` + `Rural Devt - Detailed Projects` or multi-vertical Nirmaan workbooks) → live preview → populate PostgreSQL + archive original workbook in Blob Storage.
   - Export live database state back to Nirmaan's `.xlsx` format or print/export Donor-Ready PDF reports.

## Challenge 1 Tech Stack (100% Open Source & Zero Cost)
| Layer | Technology |
|---|---|
| **Frontend & UI** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS |
| **Backend & API** | Node.js, Next.js Route Handlers, Custom Reporting |
| **Authentication & RBAC** | Better Auth (`better-auth`) with PostgreSQL session & role management |
| **Database** | PostgreSQL 16 (Docker Compose) |
| **Blob Storage** | `@azure/storage-blob` + **Azurite** open-source Azure Blob emulator (with local disk fallback) |
| **Containers & CI/CD** | Docker, Docker Compose, GitHub Actions (`.github/workflows/ci.yml`), Azure VM setup |
| **Excel Engine** | SheetJS (`xlsx`) for multi-sheet Nirmaan parsing & export |

## Quick Local Demo Setup
```bash
# 1. Start PostgreSQL 16 & Azurite Blob Storage
docker compose up -d postgres azurite

# 2. Install dependencies & initialize database
npm install
npm run db:migrate
npm run db:seed

# 3. Start the application
npm run dev
```
Open **http://localhost:3005** and use the **One-Click Role Demo Sign-In** cards on `/login`:
- **Admin**: `admin@nirmaan.org` / `Nirmaan@2026`
- **Partnership Team**: `partnership@nirmaan.org` / `Nirmaan@2026`
- **Operations Team**: `operations@nirmaan.org` / `Nirmaan@2026`

## Verification & Tests
```bash
npm run typecheck
npm test
npm run build
```
