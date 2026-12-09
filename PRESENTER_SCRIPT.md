# Nirmaan CSR Hub — Live Demo Presenter Script (12 Slides)

Use this presenter guide alongside `Nirmaan_CSR_Hub_Product_Showcase.pptx` during your live product demonstration.

---

### Slide 1 — Product Introduction
> "Good morning everyone. Today we're presenting **Nirmaan CSR Hub** — one unified workspace that connects corporate donor conversations directly to village-level execution on the ground. Instead of coordinating CSR projects over scattered email threads, phone calls, and static spreadsheets, Partnerships, Operations, and Leadership now work from a single live source of truth."

### Slide 2 — The Problem
> "Let's look at why this problem matters. Corporate donors communicate exclusively over email and phone — they never log into an NGO's internal software. Today, when a donor reaches out, Partnerships relays requirements manually to Operations by phone or email. Operations maintains ground estimates and monthly deliverables in separate vertical spreadsheets, and when a donor asks for an update, both teams scramble to compile statuses manually. That creates delays, version conflicts, and fragile spreadsheet formulas."

### Slide 3 — Our Solution
> "Nirmaan CSR Hub solves this without forcing donors to change how they communicate. Donors stay on email and phone. Internally, every requirement enters one shared workspace with clear role boundaries: Partnerships owns donor intake and approvals, Operations owns ground feasibility, quotations, and execution, and Admin governs access and auditability. And structurally, the system enforces Nirmaan's core business rule: one donor can support multiple projects, while every project is allocated to a single donor only."

### Slide 4 — Product Overview
> "Here is the actual live application dashboard. Across the top and left navigation, teams move seamlessly between the Portfolio Dashboard, all seven program verticals — with Rural Development front and center — the Partnership-to-Operations Hub, Donor Portfolio, Workbook Sync, and Reporting. Every status badge and vertical summary updates automatically from the underlying deliverables rather than manual copy-paste."

### Slide 5 — Key Selling Point 1: Partnership ↔ Operations Collaboration Hub
> "Our first key differentiator is the Collaboration Hub. When a donor calls or emails, Partnerships logs the requirement once — capturing the donor, preferred vertical, budget, and context. Operations sees it immediately, surveys the ground, and responds right inside the same card with an itemized quotation or a ready-to-pitch project from the Available Projects Pool. Once the donor confirms by email or phone, one click converts the approved proposal into an active single-donor project with its MoU line items automatically populated."

### Slide 6 — Key Selling Point 2: Live MoU Line Items, Automated RAG & Monthly Gantt
> "Our second differentiator is how we transform Nirmaan's Rural Development Detailed Projects tracker. Every project breaks down into MoU deliverables with start and end dates, inline field notes, and a clickable 12-month milestone matrix. Even better, we automated Nirmaan's exact deadline alert rules in the backend — so overdue starts or missed end dates automatically trigger Red and Amber alerts and roll up project health, while MoUs and site photos stay attached directly to the project."

### Slide 7 — Key Selling Point 3: Smart Nirmaan Workbook Ingestion
> "Adoption shouldn't require re-typing hundreds of existing rows. Our Smart Spreadsheet Importer accepts Nirmaan's real multi-sheet `.xlsx` workbooks directly. It automatically recognizes grouped project blocks, monthly milestone columns, and vertical tabs, shows a safe validation preview — including single-donor checks — archives the original file in Blob Storage, and populates PostgreSQL in seconds."

### Slide 8 — End-to-End User Journey
> "Putting it all together, a project moves cleanly through five stages: Partnership logs the donor's call or email; Operations submits a ground quote or links an Available Project; Partnership confirms donor approval and locks single-donor allocation; Operations tracks MoU milestones and field updates on the ground; and Partnerships exports an instant donor-ready update."

### Slide 9 — Technical Architecture
> "Under the hood, the platform is built cleanly on an open-source, zero-cost stack: Next.js and React power the interactive UI; Node.js APIs and Better Auth enforce server-side role security; SheetJS and our custom reporting and RAG engines handle Excel parsing, deadline alerts, and PDF exports; PostgreSQL enforces relational single-donor integrity; and Azure Blob Storage via Azurite stores documents — all packaged with Docker and GitHub Actions CI/CD for portability."

### Slide 10 — What Makes Us Different?
> "Compared to generic project trackers or spreadsheets, Nirmaan CSR Hub is tailored to how CSR teams actually operate: structured Partnership-to-Ops quoting, an Available Projects Pool ready to pitch, enforced single-donor governance, automated deadline alerts, direct Excel onboarding, and one-click donor-ready reports like the one shown on the right."

### Slide 11 — Practical Impact & Future Scope
> "Today, every core workflow shown in this deck is live and demonstrable — helping Partnerships respond faster, Operations stay ahead of delays, Leadership monitor all verticals, and donors receive clear, consistent updates. Looking ahead, the modular architecture is ready to add automated email intake webhooks, scheduled donor digest alerts, offline mobile field-photo capture, and multi-year trend analytics."

### Slide 12 — Closing
> "In short: **Nirmaan CSR Hub** brings clarity for Partnerships, confidence for Operations, and trust for every donor — so teams spend less time chasing emails and spreadsheets, and more time delivering impact on the ground. Let's jump into the live demo!"
