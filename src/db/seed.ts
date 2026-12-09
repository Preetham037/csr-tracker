try {
  process.loadEnvFile();
} catch {
  // ignore when env vars already provided
}
import fs from "node:fs/promises";
import path from "node:path";
import { auth, type AppRole } from "../lib/auth";
import { pool } from "../lib/db";
import { computeLineItemAlert, normalizeExecutionStatus, normalizeRagStatus } from "../lib/rag-engine";
import { runAllMigrations } from "./migrate";

interface SeedLineItem {
  title: string;
  startDate: string | null;
  endDate: string | null;
  executionStatus: string | null;
  statusNotes: string | null;
  milestones: Record<string, string>;
}

interface SeedProject {
  verticalSlug: string;
  sNo: number;
  donor: string;
  projectName: string;
  location: string;
  district: string | null;
  state: string | null;
  beneficiaries: number;
  verticalLead: string | null;
  projectLead: string | null;
  partnershipManager: string | null;
  financePoc: string | null;
  financialYear: string | null;
  mouDuration: string | null;
  projectType: string | null;
  status: string | null;
  cdoChecked: string | null;
  renewalStatus: string | null;
  remarks: string | null;
  ragStatus: string | null;
  ragReason: string | null;
  lineItems: SeedLineItem[];
}

interface SeedFile {
  verticals: Array<{ slug: string; name: string; code: string }>;
  projects: SeedProject[];
}

const DEMO_USERS: Array<{
  name: string;
  email: string;
  password: string;
  role: AppRole;
  department: string;
  verticalSlug: string;
}> = [
  {
    name: "Nirmaan Admin",
    email: "admin@nirmaan.org",
    password: "Nirmaan@2026",
    role: "ADMIN",
    department: "Administration & CDO",
    verticalSlug: "all",
  },
  {
    name: "Sana (Partnerships Lead)",
    email: "partnership@nirmaan.org",
    password: "Nirmaan@2026",
    role: "PARTNERSHIP",
    department: "Corporate Partnerships",
    verticalSlug: "all",
  },
  {
    name: "Satish (Rural Devt Ops)",
    email: "operations@nirmaan.org",
    password: "Nirmaan@2026",
    role: "OPERATIONS",
    department: "Rural Development Operations",
    verticalSlug: "rural-development",
  },
  {
    name: "Manohar G (Education Ops)",
    email: "manohar.ops@nirmaan.org",
    password: "Nirmaan@2026",
    role: "OPERATIONS",
    department: "Holistic Education Operations",
    verticalSlug: "holistic-education",
  },
];

async function ensureDemoUsers() {
  for (const u of DEMO_USERS) {
    const existing = await pool.query(`SELECT id FROM "user" WHERE email = $1`, [u.email]);
    if (existing.rowCount === 0) {
      await auth.api.signUpEmail({
        body: {
          name: u.name,
          email: u.email,
          password: u.password,
          role: u.role,
          department: u.department,
          verticalSlug: u.verticalSlug,
        },
      });
    } else {
      await pool.query(
        `UPDATE "user" SET role = $1, department = $2, "verticalSlug" = $3 WHERE email = $4`,
        [u.role, u.department, u.verticalSlug, u.email]
      );
    }
  }
}

async function seed() {
  console.log("Running migrations...");
  await runAllMigrations();

  console.log("Ensuring Better Auth demo users...");
  await ensureDemoUsers();

  const existingProjects = await pool.query(`SELECT COUNT(*)::int AS cnt FROM projects`);
  if (existingProjects.rows[0].cnt > 0) {
    console.log(`Database already seeded (${existingProjects.rows[0].cnt} projects). Skipping bulk insert.`);
    return;
  }

  const seedPath = path.join(process.cwd(), "src/db/seed-data.json");
  const raw = await fs.readFile(seedPath, "utf8");
  const data = JSON.parse(raw) as SeedFile;

  const verticalDescriptions: Record<string, { desc: string; lead: string }> = {
    "rural-development": {
      desc: "Village Adoption Program (VAP), solar infrastructure, livelihoods, water & sanitation.",
      lead: "Satish",
    },
    "holistic-education": {
      desc: "School Transformation, AI & Digital Labs, Career Saathi / Super 30, STEM empowerment.",
      lead: "Manohar G",
    },
    "skills-empowerment": {
      desc: "Youth employability, Women in FinTech, Hunar Prayaas & placement centers.",
      lead: "Srinivas Palemoni",
    },
    "health-wellbeing": {
      desc: "WhiteCoats Family Clinics, HPV vaccination, rural health camps & maternal care.",
      lead: "Dr. Rajesh",
    },
    "environment-sustainability": {
      desc: "Stepwell restoration, urban forestry, solar microgrids & kitchen gardens.",
      lead: "Thirupathi B",
    },
    "disaster-relief": {
      desc: "Emergency flood relief, rehabilitation kits, community resilience.",
      lead: "Abdul Khadar",
    },
    "community-development": {
      desc: "DEI & HIC initiatives, Bhavith Centers, inclusive livelihood cafes.",
      lead: "Swathi",
    },
  };

  const verticalMap = new Map<string, number>();
  for (let i = 0; i < data.verticals.length; i++) {
    const v = data.verticals[i];
    const meta = verticalDescriptions[v.slug] || { desc: v.name, lead: "Vertical Lead" };
    const res = await pool.query(
      `INSERT INTO verticals (slug, name, code, description, lead_name, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [v.slug, v.name, v.code, meta.desc, meta.lead, i + 1]
    );
    verticalMap.set(v.slug, res.rows[0].id);
  }

  const donorMap = new Map<string, number>();
  async function getOrCreateDonor(name: string): Promise<number> {
    const clean = name.trim();
    const key = clean.toLowerCase();
    if (donorMap.has(key)) return donorMap.get(key)!;
    const res = await pool.query(
      `INSERT INTO donors (name, contact_email, contact_phone, communication_channel)
       VALUES ($1, $2, $3, 'Email / Phone')
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        clean,
        `csr@${clean.toLowerCase().replace(/[^a-z0-9]/g, "")}.example.com`,
        "+91-40-2300-XXXX",
      ]
    );
    donorMap.set(key, res.rows[0].id);
    return res.rows[0].id;
  }

  let seq = 1;
  const codeByVertical = new Map<string, string>();
  for (const v of data.verticals) codeByVertical.set(v.slug, v.code);

  const insertedProjectIds: number[] = [];

  for (const p of data.projects) {
    const verticalId = verticalMap.get(p.verticalSlug);
    if (!verticalId) continue;
    const donorId = await getOrCreateDonor(p.donor);
    const vCode = codeByVertical.get(p.verticalSlug) || "PRJ";
    const projectCode = `${vCode}-${String(seq++).padStart(4, "0")}`;
    const rag = normalizeRagStatus(p.ragStatus);
    const availStatus = rag === "Completed" || (p.status || "").toLowerCase().includes("complet")
      ? "COMPLETED"
      : "ONGOING";

    // Deterministic illustrative CSR budget for Rural Devt / projects when not in sheet
    const itemCount = Math.max(p.lineItems.length, 3);
    const estBudget = p.verticalSlug === "rural-development" ? itemCount * 225000 : 1200000;
    const utilized = availStatus === "COMPLETED" ? estBudget : Math.round(estBudget * 0.65);

    const projRes = await pool.query(
      `INSERT INTO projects (
        project_code, vertical_id, donor_id, availability_status, s_no,
        project_name, location_name, district, state, beneficiaries_count,
        vertical_lead, project_lead, partnership_manager, finance_poc,
        financial_year, mou_duration, project_type, execution_status,
        rag_status, rag_reason, cdo_checked, renewal_status,
        estimated_budget_inr, approved_budget_inr, utilized_budget_inr, remarks, created_by
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
      ) RETURNING id`,
      [
        projectCode,
        verticalId,
        donorId,
        availStatus,
        Math.round(p.sNo || seq),
        p.projectName,
        p.location,
        p.district,
        p.state,
        p.beneficiaries || 0,
        p.verticalLead,
        p.projectLead,
        p.partnershipManager,
        p.financePoc,
        p.financialYear || "2025-26",
        p.mouDuration,
        p.projectType || "New",
        p.status || "In-Progress",
        rag,
        p.ragReason,
        p.cdoChecked,
        p.renewalStatus || "Yet to update the status",
        estBudget,
        estBudget,
        utilized,
        p.remarks,
        "Seed Import (Nirmaan Reference Workbook)",
      ]
    );
    const projectId = projRes.rows[0].id as number;
    insertedProjectIds.push(projectId);

    for (let liIdx = 0; liIdx < p.lineItems.length; liIdx++) {
      const li = p.lineItems[liIdx];
      const exec = normalizeExecutionStatus(li.executionStatus);
      const computed = computeLineItemAlert(exec, li.startDate, li.endDate);
      await pool.query(
        `INSERT INTO project_line_items (
          project_id, sort_order, title, start_date, end_date,
          execution_status, computed_alert, status_notes, budget_inr, milestones, updated_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          projectId,
          liIdx + 1,
          li.title,
          li.startDate,
          li.endDate,
          exec,
          computed.alertText,
          li.statusNotes,
          p.verticalSlug === "rural-development" ? 225000 : 150000,
          JSON.stringify(li.milestones || {}),
          p.projectLead || "Operations Lead",
        ]
      );
    }
  }

  // Seed 4 Available Projects (unallocated pool prepared by Operations for Partnership to pitch!)
  const rdId = verticalMap.get("rural-development")!;
  const eduId = verticalMap.get("holistic-education")!;
  const skillsId = verticalMap.get("skills-empowerment")!;

  const availableTemplates = [
    {
      code: "RD-AVAIL-01",
      verticalId: rdId,
      name: "Village Adoption Program (Ready-to-Fund)",
      loc: "Peddagudem",
      dist: "Nagarkurnool",
      state: "Telangana",
      ben: 420,
      lead: "Satish",
      budget: 2450000,
      remarks: "Baseline survey completed by Rural Devt Operations. Ready for CSR adoption.",
      items: [
        "Need Assessment & Baseline Household Survey",
        "Solar Streetlights (20 units) - Procurement & Installation",
        "RO Drinking Water Unit with Shed",
        "Women Livelihood Dairy Units (10 beneficiaries)",
        "Primary School Digital Classroom & Furniture",
      ],
    },
    {
      code: "RD-AVAIL-02",
      verticalId: rdId,
      name: "Solar Irrigation & Farm Livelihoods",
      loc: "Eturnagaram Cluster",
      dist: "Mulugu",
      state: "Telangana",
      ben: 650,
      lead: "Sowmya",
      budget: 3100000,
      remarks: "Vendor quotations collected for 5 solar borewells and seed banks.",
      items: [
        "Community Borewell & Solar Pumping System (5 units)",
        "Agriculture Tool Bank (Seeders, Sprayers, Tarpaulin)",
        "Farmer Training on Sustainable Millet Cultivation",
        "Monitoring & Quarterly Financial Utilization Report",
      ],
    },
    {
      code: "EDU-AVAIL-01",
      verticalId: eduId,
      name: "Super 30 Rural STEM & Career Saathi Cohort",
      loc: "Telangana Rural Cluster",
      dist: "Wanaparthy",
      state: "Telangana",
      ben: 30,
      lead: "Manohar G",
      budget: 1800000,
      remarks: "Inspired by Nirmaan USA Super 30 Career Saathi model (6-year student lifecycle support).",
      items: [
        "Identification of 30 Meritorious Rural Students (<₹2L family income)",
        "Class 11-12 Entrance Coaching, Books & Exam Fee Support",
        "Laptops & AI/Python Skilling Bootcamp",
        "1:1 Corporate Mentorship & Impact Reporting",
      ],
    },
    {
      code: "SKILLS-AVAIL-01",
      verticalId: skillsId,
      name: "Rural Youth Tech & FinTech Employability Center",
      loc: "Khammam Hub",
      dist: "Khammam",
      state: "Telangana",
      ben: 250,
      lead: "Srinivas Palemoni",
      budget: 2200000,
      remarks: "Training center space identified; ready for single-donor sponsorship.",
      items: [
        "Center Setup & 30 Workstations Procurement",
        "Batch 1-3 Youth Mobilization & Technical Training",
        "Placement Drives & 6-Month Post-Placement Tracking",
      ],
    },
  ];

  const availProjectIds: number[] = [];
  for (const tpl of availableTemplates) {
    const res = await pool.query(
      `INSERT INTO projects (
        project_code, vertical_id, donor_id, availability_status,
        project_name, location_name, district, state, beneficiaries_count,
        vertical_lead, project_lead, financial_year, mou_duration,
        project_type, execution_status, rag_status, renewal_status,
        estimated_budget_inr, remarks, created_by
      ) VALUES ($1,$2,NULL,'AVAILABLE',$3,$4,$5,$6,$7,$8,$8,'2026-27','12 Months','New','Not started','Green','Available for Pitch',$9,$10,'Satish (Operations Lead)')
      RETURNING id`,
      [
        tpl.code,
        tpl.verticalId,
        tpl.name,
        tpl.loc,
        tpl.dist,
        tpl.state,
        tpl.ben,
        tpl.lead,
        tpl.budget,
        tpl.remarks,
      ]
    );
    const pid = res.rows[0].id as number;
    availProjectIds.push(pid);
    for (let i = 0; i < tpl.items.length; i++) {
      await pool.query(
        `INSERT INTO project_line_items (project_id, sort_order, title, execution_status, computed_alert, budget_inr, milestones, updated_by)
         VALUES ($1,$2,$3,'Not Started','Line Item on Track',$4,'{}'::jsonb,'Operations')`,
        [pid, i + 1, tpl.items[i], Math.round(tpl.budget / tpl.items.length)]
      );
    }
  }

  // Seed Partnership <-> Operations Inquiries & Quotations
  const opentextId = await getOrCreateDonor("Opentext");
  const evernorthId = await getOrCreateDonor("Evernorth");
  const servicenowId = await getOrCreateDonor("Servicenow");

  const inq1 = await pool.query(
    `INSERT INTO donor_inquiries (
      inquiry_code, donor_id, vertical_id, title, donor_channel,
      donor_contact_summary, preferred_location, target_beneficiaries,
      indicative_budget_inr, expected_start_date, expected_duration,
      status, linked_project_id, created_by_name, assigned_ops_name
    ) VALUES (
      'INQ-2026-001', $1, $2,
      'Opentext Mulugu Village Expansion (Peddagudem Proposal)',
      'Email',
      'Received email from Opentext CSR Lead requesting quotation for adopting 1 additional village with RO plant, solar lights, and 10 women livelihoods.',
      'Nagarkurnool / Mulugu', 420, 2500000, '2026-05-01', '12 Months',
      'QUOTATION_SHARED', $3, 'Sana (Partnerships Lead)', 'Satish (Rural Devt Ops)'
    ) RETURNING id`,
    [opentextId, rdId, availProjectIds[0]]
  );

  await pool.query(
    `INSERT INTO quotations (
      quotation_code, inquiry_id, project_id, version, title,
      proposed_location, proposed_district, proposed_state,
      estimated_beneficiaries, total_amount_inr, line_items,
      ground_notes, status, submitted_by_name
    ) VALUES (
      'QTN-2026-001', $1, $2, 1,
      'Ground Quotation: Peddagudem Village Adoption Program',
      'Peddagudem', 'Nagarkurnool', 'Telangana',
      420, 2450000, $3,
      'Field survey completed with Gram Panchayat. Vendor quotes attached for Solar Streetlights and RO Unit.',
      'SUBMITTED_TO_PARTNERSHIP', 'Satish (Rural Devt Ops)'
    )`,
    [
      inq1.rows[0].id,
      availProjectIds[0],
      JSON.stringify([
        { item: "Need Assessment & Beneficiary Identification", unitCost: 75000, qty: 1, total: 75000 },
        { item: "Solar Streetlights (20 units @ ₹22,500)", unitCost: 22500, qty: 20, total: 450000 },
        { item: "RO Drinking Water Unit + Civil Shed", unitCost: 550000, qty: 1, total: 550000 },
        { item: "Women Livelihood Dairy Units", unitCost: 85000, qty: 10, total: 850000 },
        { item: "Primary School Smart Infra & Monitoring", unitCost: 525000, qty: 1, total: 525000 },
      ]),
    ]
  );

  await pool.query(
    `INSERT INTO donor_inquiries (
      inquiry_code, donor_id, vertical_id, title, donor_channel,
      donor_contact_summary, preferred_location, target_beneficiaries,
      indicative_budget_inr, expected_start_date, expected_duration,
      status, created_by_name, assigned_ops_name
    ) VALUES (
      'INQ-2026-002', $1, $2,
      'Evernorth Phase-2 Borewells & Solar Micro-Grid Request',
      'Phone',
      'Call with Evernorth CSR Manager: wants feasibility check and quotation for solar borewell completion in Choutapalli & Gudibanda.',
      'Nagarkurnool', 314, 1850000, '2026-05-15', '9 Months',
      'SUBMITTED_TO_OPS', 'Sana (Partnerships Lead)', 'Satish (Rural Devt Ops)'
    )`,
    [evernorthId, rdId]
  );

  await pool.query(
    `INSERT INTO donor_inquiries (
      inquiry_code, donor_id, vertical_id, title, donor_channel,
      donor_contact_summary, preferred_location, target_beneficiaries,
      indicative_budget_inr, expected_start_date, expected_duration,
      status, linked_project_id, created_by_name, assigned_ops_name
    ) VALUES (
      'INQ-2026-003', $1, $2,
      'ServiceNow Super 30 Rural STEM Scholarship Cohort',
      'Email',
      'Donor confirmed funding via email for 30 rural students under Career Saathi Super 30 model. Ready to convert to active project.',
      'Wanaparthy', 30, 1800000, '2026-06-01', '12 Months',
      'DONOR_APPROVED', $3, 'Sana (Partnerships Lead)', 'Manohar G (Education Ops)'
    )`,
    [servicenowId, eduId, availProjectIds[2]]
  );

  // Seed unified activity timeline
  const logs = [
    ["INQUIRY", inq1.rows[0].id, "Sana (Partnerships Lead)", "PARTNERSHIP", "INQUIRY_CREATED", "Logged Opentext CSR email request for Peddagudem village adoption (₹25L indicative budget)."],
    ["QUOTATION", 1, "Satish (Rural Devt Ops)", "OPERATIONS", "QUOTATION_SUBMITTED", "Completed ground survey and submitted QTN-2026-001 (₹24.5L) with 5 MoU line items to Partnerships."],
    ["INQUIRY", 2, "Sana (Partnerships Lead)", "PARTNERSHIP", "INQUIRY_CREATED", "Logged Evernorth phone call requirement for Phase-2 solar borewells; awaiting Operations quotation."],
    ["PROJECT", insertedProjectIds[0] || 1, "Nirmaan Admin", "ADMIN", "WORKBOOK_SYNCED", `Imported ${data.projects.length} CSR projects across 7 verticals from Nirmaan Reference Workbook.`],
  ];

  for (const [etype, eid, aname, arole, act, msg] of logs) {
    await pool.query(
      `INSERT INTO activity_logs (entity_type, entity_id, actor_name, actor_role, action, message)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [etype, eid, aname, arole, act, msg]
    );
  }

  console.log(`Seed complete! Inserted ${data.projects.length} workbook projects + ${availableTemplates.length} available projects.`);
}

if (require.main === module) {
  seed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Seed failed:", err);
      await pool.end();
      process.exit(1);
    });
}
