import pptxgen from "pptxgenjs";
import path from "node:path";
import fs from "node:fs";

const SHOTS_DIR = path.join(process.cwd(), "screenshots");
const DIAG_DIR = path.join(SHOTS_DIR, "diagrams");
const OUT_FILE = path.join(
  process.cwd(),
  "Nirmaan_CSR_Hub_Product_Showcase.pptx"
);

const C = {
  navy: "0F172A",
  slateDark: "1E293B",
  slate: "475569",
  muted: "64748B",
  border: "E2E8F0",
  borderStrong: "CBD5E1",
  bgLight: "F8FAFC",
  white: "FFFFFF",
  teal: "0D9488",
  tealDark: "0F766E",
  tealLight: "99F6E4",
  tealSoft: "F0FDFA",
  blue: "2563EB",
  blueSoft: "EFF6FF",
  amber: "D97706",
  emerald: "16A34A",
  purple: "7C3AED",
};

function addChrome(slide, eyebrow, title, subtitle, pageNum) {
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.06,
    fill: { color: C.teal },
  });

  slide.addText(eyebrow.toUpperCase(), {
    x: 0.6,
    y: 0.2,
    w: 8.5,
    h: 0.22,
    fontSize: 9.5,
    bold: true,
    color: C.tealDark,
    charSpacing: 1.5,
  });

  slide.addText(title, {
    x: 0.6,
    y: 0.42,
    w: 10.6,
    h: 0.42,
    fontSize: 21.5,
    bold: true,
    color: C.navy,
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.6,
      y: 0.84,
      w: 11.4,
      h: 0.26,
      fontSize: 10.8,
      color: C.muted,
    });
  }

  slide.addShape("roundRect", {
    x: 11.2,
    y: 0.32,
    w: 1.55,
    h: 0.32,
    fill: { color: C.tealSoft },
    line: { color: C.teal, width: 0.6 },
    rectRadius: 0.16,
  });
  slide.addText("Nirmaan CSR Hub", {
    x: 11.2,
    y: 0.32,
    w: 1.55,
    h: 0.32,
    align: "center",
    valign: "middle",
    fontSize: 9,
    bold: true,
    color: C.tealDark,
  });

  slide.addShape("line", {
    x: 0.6,
    y: 1.15,
    w: 12.13,
    h: 0,
    line: { color: C.border, width: 0.8 },
  });

  slide.addText("Nirmaan CSR Hub  ·  Live Product Demonstration", {
    x: 0.6,
    y: 7.14,
    w: 8.0,
    h: 0.24,
    fontSize: 9,
    color: C.muted,
  });
  slide.addText(`${pageNum} / 12`, {
    x: 11.73,
    y: 7.14,
    w: 1.0,
    h: 0.24,
    align: "right",
    fontSize: 9,
    bold: true,
    color: C.slate,
  });
}

function addFramedVisual(slide, fullPath, x, y, w, h, caption, darkBorder = false) {
  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    fill: { color: C.white },
    line: { color: darkBorder ? "334155" : C.borderStrong, width: 1 },
    rectRadius: 0.1,
    shadow: { type: "outer", color: "0F172A", blur: 10, offset: 3, angle: 45, opacity: 0.12 },
  });

  const capH = caption ? 0.36 : 0;
  if (fs.existsSync(fullPath)) {
    slide.addImage({
      path: fullPath,
      x: x + 0.08,
      y: y + 0.08,
      w: w - 0.16,
      h: h - 0.16 - capH,
      sizing: { type: "contain", w: w - 0.16, h: h - 0.16 - capH },
    });
  }

  if (caption) {
    slide.addShape("line", {
      x: x + 0.08,
      y: y + h - capH,
      w: w - 0.16,
      h: 0,
      line: { color: C.border, width: 0.6 },
    });
    slide.addText(caption, {
      x: x + 0.16,
      y: y + h - capH + 0.03,
      w: w - 0.32,
      h: capH - 0.06,
      fontSize: 9.5,
      bold: true,
      color: C.slateDark,
      valign: "middle",
    });
  }
}

function addPin(slide, num, x, y, color = C.teal) {
  slide.addShape("ellipse", {
    x,
    y,
    w: 0.28,
    h: 0.28,
    fill: { color },
    line: { color: C.white, width: 1.4 },
  });
  slide.addText(String(num), {
    x,
    y,
    w: 0.28,
    h: 0.28,
    align: "center",
    valign: "middle",
    fontSize: 9.5,
    bold: true,
    color: C.white,
  });
}

async function buildDeck() {
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE"; // Exact 13.333" x 7.5"
  pptx.author = "Nirmaan CSR Hub";
  pptx.title = "Nirmaan CSR Hub — Product Showcase";

  // =========================================================================
  // SLIDE 1: PRODUCT INTRODUCTION (HERO + LIVE APP DASHBOARD PHOTO)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };
    s.addShape("rect", { x: 0, y: 0, w: 0.14, h: 7.5, fill: { color: C.teal } });
    s.addShape("rect", { x: 6.5, y: 0, w: 6.833, h: 7.5, fill: { color: "0B1324" } });

    s.addShape("roundRect", {
      x: 0.7,
      y: 1.15,
      w: 3.15,
      h: 0.36,
      fill: { color: "134E4A" },
      line: { color: C.teal, width: 0.8 },
      rectRadius: 0.18,
    });
    s.addText("UNIFIED CSR OPERATIONS PLATFORM", {
      x: 0.7,
      y: 1.15,
      w: 3.15,
      h: 0.36,
      align: "center",
      valign: "middle",
      fontSize: 9,
      bold: true,
      color: C.tealLight,
    });

    s.addText("Nirmaan CSR Hub", {
      x: 0.7,
      y: 1.72,
      w: 5.5,
      h: 0.85,
      fontSize: 40,
      bold: true,
      color: C.white,
    });

    s.addText("One unified workspace from donor call to village impact.", {
      x: 0.7,
      y: 2.6,
      w: 5.4,
      h: 0.72,
      fontSize: 19,
      color: C.tealLight,
    });

    s.addText(
      "Connects Partnerships, Ground Operations, and Leadership in a single source of truth — replacing scattered donor emails, phone notes, and manual spreadsheets.",
      {
        x: 0.7,
        y: 3.55,
        w: 5.4,
        h: 1.05,
        fontSize: 12.5,
        color: "CBD5E1",
      }
    );

    const tags = [
      "Partnership ↔ Operations Handoff Hub",
      "Live MoU Deliverables & Monthly Gantt",
      "Smart Excel Ingestion & Donor Reports",
    ];
    tags.forEach((t, i) => {
      const ty = 4.95 + i * 0.48;
      s.addShape("roundRect", {
        x: 0.7,
        y: ty,
        w: 4.65,
        h: 0.38,
        fill: { color: C.slateDark },
        line: { color: "334155", width: 0.8 },
        rectRadius: 0.08,
      });
      s.addShape("ellipse", { x: 0.86, y: ty + 0.12, w: 0.14, h: 0.14, fill: { color: C.teal } });
      s.addText(t, { x: 1.12, y: ty, w: 4.1, h: 0.38, valign: "middle", fontSize: 10.5, bold: true, color: C.white });
    });

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "02-dashboard.png"),
      6.35,
      1.25,
      6.42,
      5.0,
      "Live Application Photo · Portfolio & Rural Development Command Center",
      true
    );

    s.addText("Nirmaan Organization  ·  Live Product Demonstration", {
      x: 0.7,
      y: 6.88,
      w: 6.0,
      h: 0.25,
      fontSize: 9.5,
      color: "94A3B8",
    });
  }

  // =========================================================================
  // SLIDE 2: THE PROBLEM (BESPOKE PROBLEM INFOGRAPHIC)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "The Problem",
      "Why Scattered Emails and Spreadsheets Slow Down Social Impact",
      "Corporate donors stay on email and phone — leaving internal teams chasing updates across disconnected tools.",
      2
    );

    addFramedVisual(
      s,
      path.join(DIAG_DIR, "02-problem-workflow.jpg"),
      0.6,
      1.32,
      12.13,
      5.6,
      "Current Manual Bottleneck: Disconnected donor intake, fragmented vertical Excel sheets, and reactive reporting"
    );
  }

  // =========================================================================
  // SLIDE 3: OUR SOLUTION (BESPOKE BEFORE/AFTER + CORE PILLARS)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Our Solution",
      "One Shared Workspace — Without Changing How Donors Communicate",
      "Donors keep using email and phone, while Partnerships, Operations, and Admin operate on one connected flow.",
      3
    );

    addFramedVisual(
      s,
      path.join(DIAG_DIR, "03-solution-before-after.jpg"),
      0.6,
      1.3,
      12.13,
      4.18
    );

    const pillars = [
      [
        "Role-Clarity & Security",
        "Dedicated logins for Admin, Partnership, and Operations — each team sees clear next actions.",
        C.blue,
      ],
      [
        "Rural Devt + All 7 Verticals",
        "Models Village Adoption line items & monthly milestones alongside Education, Skills, Health & more.",
        C.tealDark,
      ],
      [
        "Strict Single-Donor Rule",
        "One corporate donor can fund many projects; every project stays cleanly locked to one donor.",
        C.emerald,
      ],
    ];
    pillars.forEach(([t, d, col], i) => {
      const px = 0.6 + i * 4.11;
      s.addShape("roundRect", {
        x: px,
        y: 5.64,
        w: 3.91,
        h: 1.32,
        fill: { color: C.white },
        line: { color: C.borderStrong, width: 0.9 },
        rectRadius: 0.08,
      });
      s.addShape("rect", { x: px, y: 5.64, w: 0.07, h: 1.32, fill: { color: col } });
      s.addText(t, { x: px + 0.2, y: 5.74, w: 3.55, h: 0.28, fontSize: 11.5, bold: true, color: col });
      s.addText(d, { x: px + 0.2, y: 6.06, w: 3.55, h: 0.78, fontSize: 9.8, color: C.slate });
    });
  }

  // =========================================================================
  // SLIDE 4: PRODUCT OVERVIEW (ONE LARGE ANNOTATED DASHBOARD PHOTO)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Product Overview",
      "Real-Time Portfolio Visibility Across Every Nirmaan Vertical",
      "Leadership, Partnerships, and Operations share one live view from executive overview down to village deliverables.",
      4
    );

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "02-dashboard.png"),
      0.6,
      1.35,
      8.15,
      5.52,
      "Live App Screen · Master Portfolio & Rural Development Dashboard"
    );

    addPin(s, 1, 0.72, 2.3, C.tealDark);
    addPin(s, 2, 4.95, 3.0, C.amber);
    addPin(s, 3, 4.95, 5.15, C.blue);

    const modules = [
      [
        "1. Role-Aware Navigation",
        "Instant access to Master Dashboard, Verticals & Projects, Partnership ↔ Ops Hub, Donors, Excel Sync, and Reports.",
        C.tealDark,
      ],
      [
        "2. Rural Devt Flagship Spotlight",
        "Surfaces active village projects, MoU deliverable completion, available proposals, and overdue Red/Amber alerts.",
        C.amber,
      ],
      [
        "3. Unified 7-Vertical Matrix",
        "Aggregates project health and beneficiary reach across Rural Devt, Education, Skills, Health, Environment, DR & DEIHIC.",
        C.blue,
      ],
      [
        "4. One-Click Actions",
        "Jump straight into detailed village tracking or upload an updated Nirmaan workbook without leaving the screen.",
        C.slateDark,
      ],
    ];
    modules.forEach(([t, d, col], i) => {
      const my = 1.35 + i * 1.4;
      s.addShape("roundRect", {
        x: 9.0,
        y: my,
        w: 3.73,
        h: 1.28,
        fill: { color: C.white },
        line: { color: C.borderStrong, width: 0.9 },
        rectRadius: 0.08,
      });
      s.addText(t, { x: 9.16, y: my + 0.1, w: 3.42, h: 0.28, fontSize: 11, bold: true, color: col });
      s.addText(d, { x: 9.16, y: my + 0.4, w: 3.42, h: 0.8, fontSize: 9.6, color: C.slate });
    });
  }

  // =========================================================================
  // SLIDE 5: KEY SELLING POINT 1 — COLLABORATION HUB
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Key Selling Point 1",
      "Partnership ↔ Operations Hub: Zero Email Tag on Quotes & Proposals",
      "Every donor requirement, ground quotation, and ready-to-pitch Available Project lives in one structured workflow.",
      5
    );

    const pts = [
      [
        "Capture Donor Asks Directly",
        "Partnerships logs donor calls or emails once — capturing preferred vertical, location, indicative budget, and contact summary.",
        C.blue,
      ],
      [
        "Operations Ground Quotations",
        "Operations responds right on the inquiry with itemized cost breakdowns and field feasibility notes — or links an Available Project.",
        C.tealDark,
      ],
      [
        "One-Click Project Launch",
        "Once the donor confirms, Partnerships converts the approved quote into an active Single-Donor Project with MoU line items ready.",
        C.emerald,
      ],
    ];
    pts.forEach(([t, d, col], i) => {
      const py = 1.38 + i * 1.84;
      s.addShape("roundRect", {
        x: 0.6,
        y: py,
        w: 3.85,
        h: 1.66,
        fill: { color: C.white },
        line: { color: C.borderStrong, width: 0.9 },
        rectRadius: 0.09,
      });
      s.addShape("rect", { x: 0.6, y: py, w: 0.07, h: 1.66, fill: { color: col } });
      s.addText(t, { x: 0.82, y: py + 0.14, w: 3.45, h: 0.3, fontSize: 12, bold: true, color: col });
      s.addText(d, { x: 0.82, y: py + 0.48, w: 3.45, h: 1.05, fontSize: 10, color: C.slate });
    });

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "05-collaboration-hub.png"),
      4.7,
      1.38,
      8.03,
      5.48,
      "Live App Screen · Donor Inquiries, Ground Quotations & Available Projects Pool"
    );
    addPin(s, 1, 9.85, 2.32, C.emerald);
    addPin(s, 2, 10.1, 5.4, C.blue);
  }

  // =========================================================================
  // SLIDE 6: KEY SELLING POINT 2 — AUTOMATED RAG ALERTS & GANTT MATRIX
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Key Selling Point 2",
      "Live Rural Devt Line-Item Matrix & Automated RAG Deadline Alerts",
      "Upgrades Nirmaan's 'Rural Devt - Detailed Projects' tab into a live execution workspace with zero broken formulas.",
      6
    );

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "clean-04b-rag-alerts.png"),
      0.6,
      1.36,
      5.95,
      4.15,
      "Automated Deadline Engine · Flags Missed Start/End Dates & Inline Notes"
    );

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "clean-04-gantt-matrix.png"),
      6.78,
      1.36,
      5.95,
      4.15,
      "Interactive Monthly Gantt · Click Any Month Cell to Log Milestones"
    );

    const ganttPts = [
      [
        "Formula-Driven RAG Alerts",
        "Automatically evaluates start/end deadlines against today's date and rolls up project Red/Amber/Green health.",
        C.red,
      ],
      [
        "Inline Field Notes & Attachments",
        "Operations updates 'Status as on today' and attaches MoUs, vendor quotes, or site photos via Blob Storage.",
        C.amber,
      ],
      [
        "Zero Formula Breakage",
        "Replaces fragile spreadsheet cell formulas with validated database state and immutable project audit logs.",
        C.tealDark,
      ],
    ];
    ganttPts.forEach(([t, d, col], i) => {
      const gx = 0.6 + i * 4.11;
      s.addShape("roundRect", {
        x: gx,
        y: 5.66,
        w: 3.91,
        h: 1.32,
        fill: { color: C.white },
        line: { color: C.borderStrong, width: 0.9 },
        rectRadius: 0.08,
      });
      s.addText(t, { x: gx + 0.16, y: 5.74, w: 3.6, h: 0.26, fontSize: 11.2, bold: true, color: col });
      s.addText(d, { x: gx + 0.16, y: 6.04, w: 3.6, h: 0.85, fontSize: 9.6, color: C.slate });
    });
  }

  // =========================================================================
  // SLIDE 7: KEY SELLING POINT 3 — SMART EXCEL WORKBOOK INGESTION
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Key Selling Point 3",
      "Smart Spreadsheet Ingestion: Onboard Existing Workbooks in Seconds",
      "Upload existing multi-sheet Nirmaan workbooks to preview grouped MoU blocks and populate live records immediately.",
      7
    );

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "06-excel-import.png"),
      0.6,
      1.38,
      8.05,
      5.48,
      "Live App Screen · Nirmaan Multi-Sheet Workbook Parser & Validation Preview"
    );
    addPin(s, 1, 5.2, 2.3, C.tealDark);
    addPin(s, 2, 7.65, 3.85, C.emerald);

    const impPts = [
      [
        "Reads Grouped Nirmaan Sheets",
        "Automatically detects Dashboard and Detailed Projects sheets across verticals — handling multi-row grouped MoU deliverables and monthly columns.",
      ],
      [
        "Safe Preview & Single-Donor Check",
        "Shows parsed projects, line items, milestones, and any donor-separation warnings before committing to PostgreSQL.",
      ],
      [
        "Blob Archival & Round-Trip Export",
        "Archives the uploaded .xlsx in Blob Storage for traceability and lets teams export live updates back to Excel anytime.",
      ],
    ];
    impPts.forEach(([t, d], i) => {
      const iy = 1.38 + i * 1.84;
      s.addShape("roundRect", {
        x: 8.9,
        y: iy,
        w: 3.83,
        h: 1.66,
        fill: { color: C.white },
        line: { color: C.borderStrong, width: 0.9 },
        rectRadius: 0.09,
      });
      s.addText(t, { x: 9.08, y: iy + 0.14, w: 3.48, h: 0.42, fontSize: 11.5, bold: true, color: C.tealDark });
      s.addText(d, { x: 9.08, y: iy + 0.6, w: 3.48, h: 0.94, fontSize: 9.8, color: C.slate });
    });
  }

  // =========================================================================
  // SLIDE 8: END-TO-END USER JOURNEY (BESPOKE JOURNEY DIAGRAM)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "End-to-End User Journey",
      "From Donor Outreach to Verified Progress Report in Five Smooth Steps",
      "Each role handles its own responsibility cleanly while sharing one live project timeline.",
      8
    );

    addFramedVisual(
      s,
      path.join(DIAG_DIR, "08-user-journey.jpg"),
      0.6,
      1.32,
      12.13,
      5.6,
      "Role-Separated Execution Flow: Donors stay external on email/phone while internal teams collaborate seamlessly"
    );
  }

  // =========================================================================
  // SLIDE 9: TECHNICAL ARCHITECTURE (BESPOKE ARCHITECTURE DIAGRAM)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Technical Architecture",
      "Clean, Open-Source Architecture Built for Security & Zero-Cost Scale",
      "Every component uses verified open-source technologies from the approved stack — containerized and cloud-portable.",
      9
    );

    addFramedVisual(
      s,
      path.join(DIAG_DIR, "09-architecture.jpg"),
      0.6,
      1.32,
      12.13,
      5.6,
      "End-to-End Open-Source Stack: Next.js · React · Node.js · Better Auth · PostgreSQL 16 · Azure Blob (Azurite) · Docker · GitHub CI/CD"
    );
  }

  // =========================================================================
  // SLIDE 10: WHAT MAKES US DIFFERENT? (BESPOKE WHY IT MATTERS GRAPHIC)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "What Makes Us Different",
      "Purpose-Built for NGO Partnerships, Ground Ops & Donor Governance",
      "Not a generic task board — every workflow reflects how CSR teams actually source, quote, execute, and report projects.",
      10
    );

    addFramedVisual(
      s,
      path.join(DIAG_DIR, "10-why-it-matters.jpg"),
      0.6,
      1.32,
      12.13,
      5.6
    );
  }

  // =========================================================================
  // SLIDE 11: PRACTICAL IMPACT & FUTURE SCOPE (LIVE REPORT PHOTO + ROADMAP)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bgLight };
    addChrome(
      s,
      "Practical Impact & Future Scope",
      "Immediate Value Today — With a Clear Path to Deeper Automation",
      "Separating verified live capabilities from planned enhancements for future rollout.",
      11
    );

    // Left: Live Donor-Ready Report Photo
    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "07-donor-report.png"),
      0.6,
      1.36,
      6.4,
      5.5,
      "Live Output Today · One-Click Donor-Ready Impact Report (PDF & .xlsx)"
    );

    // Right Top: Who Benefits Today
    s.addShape("roundRect", {
      x: 7.25,
      y: 1.36,
      w: 5.48,
      h: 2.6,
      fill: { color: C.white },
      line: { color: C.teal, width: 1 },
      rectRadius: 0.1,
    });
    s.addText("REAL-WORLD VALUE TODAY (IMPLEMENTED)", {
      x: 7.45,
      y: 1.48,
      w: 5.0,
      h: 0.28,
      fontSize: 10.5,
      bold: true,
      color: C.tealDark,
    });
    const today = [
      "Partnerships: Faster donor responses using live Available Projects & ground quotes.",
      "Operations: Clear MoU deliverables, automated deadline alerts & monthly milestones.",
      "Leadership & Admin: Full cross-vertical visibility, RBAC security & audit logs.",
      "Corporate Donors: Consistent, transparent PDF & Excel updates without needing logins.",
    ];
    today.forEach((line, i) => {
      s.addText(`✓  ${line}`, {
        x: 7.45,
        y: 1.84 + i * 0.5,
        w: 5.1,
        h: 0.45,
        fontSize: 9.8,
        color: C.slateDark,
      });
    });

    // Right Bottom: Planned Future Scope
    s.addShape("roundRect", {
      x: 7.25,
      y: 4.14,
      w: 5.48,
      h: 2.72,
      fill: { color: C.white },
      line: { color: C.blue, width: 1 },
      rectRadius: 0.1,
    });
    s.addText("PLANNED FUTURE SCOPE (NEXT PHASES)", {
      x: 7.45,
      y: 4.26,
      w: 5.0,
      h: 0.28,
      fontSize: 10.5,
      bold: true,
      color: C.blue,
    });
    const future = [
      "Email & messaging webhooks to auto-draft donor inquiries from incoming emails.",
      "Scheduled monthly/quarterly donor digest exports and Red/Amber alert notifications.",
      "Mobile offline field-visit companion for geotagged rural site photos.",
      "Dedicated Skills Training/Placement target-vs-achieved & multi-year analytics.",
    ];
    future.forEach((line, i) => {
      s.addText(`◌  ${line}`, {
        x: 7.45,
        y: 4.62 + i * 0.52,
        w: 5.1,
        h: 0.46,
        fontSize: 9.8,
        color: C.slate,
      });
    });
  }

  // =========================================================================
  // SLIDE 12: CLOSING
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.navy };
    s.addShape("rect", { x: 0, y: 0, w: 0.14, h: 7.5, fill: { color: C.teal } });

    s.addText("Nirmaan CSR Hub", {
      x: 0.75,
      y: 1.45,
      w: 5.5,
      h: 0.8,
      fontSize: 38,
      bold: true,
      color: C.white,
    });

    s.addText("Clarity for Partnerships.\nConfidence for Operations.\nTrust for Every Donor.", {
      x: 0.75,
      y: 2.38,
      w: 5.4,
      h: 1.45,
      fontSize: 21,
      bold: true,
      color: C.tealLight,
    });

    s.addText(
      "Because every hour saved from chasing scattered emails and spreadsheets is an hour reinvested into communities on the ground.",
      {
        x: 0.75,
        y: 4.1,
        w: 5.3,
        h: 0.95,
        fontSize: 13.5,
        color: "CBD5E1",
      }
    );

    s.addShape("roundRect", {
      x: 0.75,
      y: 5.35,
      w: 5.05,
      h: 1.0,
      fill: { color: C.slateDark },
      line: { color: C.teal, width: 1 },
      rectRadius: 0.1,
    });
    s.addText("Ready for Live Product Demonstration", {
      x: 0.95,
      y: 5.48,
      w: 4.65,
      h: 0.3,
      fontSize: 12.5,
      bold: true,
      color: C.white,
    });
    s.addText(
      "Watch live: Switch between Admin, Partnership, and Operations roles, import a Nirmaan workbook, and export a donor-ready report.",
      {
        x: 0.95,
        y: 5.8,
        w: 4.65,
        h: 0.45,
        fontSize: 9.8,
        color: "94A3B8",
      }
    );

    addFramedVisual(
      s,
      path.join(SHOTS_DIR, "08-donors.png"),
      6.4,
      1.3,
      6.35,
      5.0,
      "Live App Screen · Single-Donor Portfolio (One Donor Supporting Multiple Projects)",
      true
    );

    s.addText("Thank You  ·  Let's Open the Live Demo", {
      x: 0.75,
      y: 6.85,
      w: 6.0,
      h: 0.3,
      fontSize: 11,
      bold: true,
      color: C.tealLight,
    });
  }

  await pptx.writeFile({ fileName: OUT_FILE });
  console.log("Generated:", OUT_FILE);
}

buildDeck().catch((err) => {
  console.error(err);
  process.exit(1);
});
