import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { computeLineItemAlert, normalizeExecutionStatus, normalizeRagStatus } from "@/lib/rag-engine";
import { requireUser } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const { searchParams } = new URL(req.url);
  const verticalSlug = searchParams.get("verticalSlug");
  const donorId = searchParams.get("donorId");
  const availability = searchParams.get("availability");
  const ragStatus = searchParams.get("ragStatus");
  const search = searchParams.get("search")?.trim();
  const limit = Math.min(Number(searchParams.get("limit") || 200), 600);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (verticalSlug && verticalSlug !== "all") {
    params.push(verticalSlug);
    conditions.push(`v.slug = $${params.length}`);
  }
  if (donorId) {
    params.push(Number(donorId));
    conditions.push(`p.donor_id = $${params.length}`);
  }
  if (availability && availability !== "ALL") {
    params.push(availability);
    conditions.push(`p.availability_status = $${params.length}`);
  }
  if (ragStatus && ragStatus !== "ALL") {
    params.push(ragStatus);
    conditions.push(`p.rag_status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(
      p.project_name ILIKE $${params.length}
      OR p.location_name ILIKE $${params.length}
      OR COALESCE(p.district, '') ILIKE $${params.length}
      OR COALESCE(d.name, '') ILIKE $${params.length}
      OR p.project_code ILIKE $${params.length}
    )`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  params.push(limit);

  const result = await pool.query(
    `
    SELECT
      p.*,
      v.slug AS vertical_slug,
      v.name AS vertical_name,
      v.code AS vertical_code,
      d.name AS donor_name,
      COUNT(li.id)::int AS line_item_count,
      COUNT(li.id) FILTER (WHERE li.execution_status = 'Completed')::int AS completed_line_items,
      COUNT(li.id) FILTER (WHERE li.computed_alert LIKE 'RED%')::int AS red_line_items,
      COUNT(li.id) FILTER (WHERE li.computed_alert LIKE 'AMBER%')::int AS amber_line_items
    FROM projects p
    JOIN verticals v ON v.id = p.vertical_id
    LEFT JOIN donors d ON d.id = p.donor_id
    LEFT JOIN project_line_items li ON li.project_id = p.id
    ${where}
    GROUP BY p.id, v.id, d.id
    ORDER BY
      CASE WHEN p.availability_status = 'AVAILABLE' THEN 0 ELSE 1 END,
      v.sort_order ASC,
      COALESCE(p.s_no, 9999) ASC,
      p.id DESC
    LIMIT $${params.length}
  `,
    params
  );

  return NextResponse.json({ projects: result.rows });
}

export async function POST(req: NextRequest) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const body = await req.json();

  // Enforce Single-Donor-Per-Project constraint explicitly
  if (Array.isArray(body.donorIds) && body.donorIds.length > 1) {
    return NextResponse.json(
      {
        error:
          "Single-Donor Rule Violation: Each project can be allocated to one donor only (one donor can support multiple projects).",
      },
      { status: 400 }
    );
  }

  const verticalSlug = String(body.verticalSlug || "rural-development");
  const vRes = await pool.query(`SELECT id, code FROM verticals WHERE slug = $1`, [verticalSlug]);
  if (vRes.rowCount === 0) {
    return NextResponse.json({ error: `Unknown vertical: ${verticalSlug}` }, { status: 400 });
  }
  const vertical = vRes.rows[0];

  const availabilityStatus = String(
    body.availabilityStatus || (body.donorId || body.donorName ? "ONGOING" : "AVAILABLE")
  ).toUpperCase();

  let donorId: number | null = body.donorId ? Number(body.donorId) : null;
  if (!donorId && body.donorName) {
    const dName = String(body.donorName).trim();
    if (dName) {
      const dRes = await pool.query(
        `INSERT INTO donors (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [dName]
      );
      donorId = dRes.rows[0].id;
    }
  }

  if (availabilityStatus === "AVAILABLE" && donorId !== null) {
    return NextResponse.json(
      { error: "An AVAILABLE (unallocated) project cannot have a donor assigned yet." },
      { status: 400 }
    );
  }
  if (availabilityStatus !== "AVAILABLE" && !donorId) {
    return NextResponse.json(
      { error: "Ongoing/Allocated projects must be linked to a single donor." },
      { status: 400 }
    );
  }

  const projectName = String(body.projectName || "").trim();
  const locationName = String(body.locationName || "").trim();
  if (!projectName || !locationName) {
    return NextResponse.json(
      { error: "Project Name and Village/Location Name are required." },
      { status: 400 }
    );
  }

  const countRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM projects`);
  const nextNum = (countRes.rows[0].cnt as number) + 1;
  const projectCode = `${vertical.code}-${String(nextNum).padStart(4, "0")}-${Date.now().toString().slice(-3)}`;

  const ragStatus = normalizeRagStatus(body.ragStatus || "Green");
  const estBudget = Number(body.estimatedBudgetInr || 0);
  const appBudget = Number(body.approvedBudgetInr || (availabilityStatus === "AVAILABLE" ? 0 : estBudget));

  const inserted = await pool.query(
    `INSERT INTO projects (
      project_code, vertical_id, donor_id, availability_status, s_no,
      project_name, location_name, district, state, beneficiaries_count,
      vertical_lead, project_lead, partnership_manager, finance_poc,
      financial_year, mou_duration, project_type, execution_status,
      rag_status, rag_reason, cdo_checked, renewal_status,
      estimated_budget_inr, approved_budget_inr, utilized_budget_inr,
      remarks, created_by
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
    ) RETURNING *`,
    [
      projectCode,
      vertical.id,
      donorId,
      availabilityStatus,
      nextNum,
      projectName,
      locationName,
      body.district || null,
      body.state || "Telangana",
      Number(body.beneficiariesCount || 0),
      body.verticalLead || null,
      body.projectLead || authRes.user.name,
      body.partnershipManager || null,
      body.financePoc || null,
      body.financialYear || "2025-26",
      body.mouDuration || "12 Months",
      body.projectType || "New",
      body.executionStatus || (availabilityStatus === "AVAILABLE" ? "Not started" : "In-Progress"),
      ragStatus,
      body.ragReason || null,
      body.cdoChecked || null,
      body.renewalStatus || (availabilityStatus === "AVAILABLE" ? "Available for Pitch" : "Yet to update the status"),
      estBudget,
      appBudget,
      Number(body.utilizedBudgetInr || 0),
      body.remarks || null,
      authRes.user.name,
    ]
  );

  const project = inserted.rows[0];

  const items = Array.isArray(body.lineItems) ? body.lineItems : [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const exec = normalizeExecutionStatus(item.executionStatus || "Not Started");
    const alert = computeLineItemAlert(exec, item.startDate, item.endDate);
    await pool.query(
      `INSERT INTO project_line_items (
        project_id, sort_order, title, start_date, end_date,
        execution_status, computed_alert, status_notes, budget_inr, milestones, updated_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        project.id,
        i + 1,
        String(item.title || "MoU Deliverable"),
        item.startDate || null,
        item.endDate || null,
        exec,
        alert.alertText,
        item.statusNotes || null,
        Number(item.budgetInr || 0),
        JSON.stringify(item.milestones || {}),
        authRes.user.name,
      ]
    );
  }

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('PROJECT', $1, $2, $3, $4, 'PROJECT_CREATED', $5)`,
    [
      project.id,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Created ${availabilityStatus} project "${projectName} - ${locationName}" (${projectCode}).`,
    ]
  );

  return NextResponse.json({ project }, { status: 201 });
}
