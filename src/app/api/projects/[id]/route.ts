import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { computeLineItemAlert, normalizeRagStatus } from "@/lib/rag-engine";
import { requireUser } from "@/lib/rbac";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const projectId = Number(id);
  if (!Number.isFinite(projectId)) {
    return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  }

  const pRes = await pool.query(
    `SELECT p.*, v.slug AS vertical_slug, v.name AS vertical_name, v.code AS vertical_code,
            d.name AS donor_name, d.contact_email AS donor_email, d.contact_phone AS donor_phone
     FROM projects p
     JOIN verticals v ON v.id = p.vertical_id
     LEFT JOIN donors d ON d.id = p.donor_id
     WHERE p.id = $1`,
    [projectId]
  );
  if (pRes.rowCount === 0) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const [itemsRes, attRes, logsRes] = await Promise.all([
    pool.query(
      `SELECT * FROM project_line_items WHERE project_id = $1 ORDER BY sort_order ASC, id ASC`,
      [projectId]
    ),
    pool.query(
      `SELECT * FROM attachments WHERE entity_type = 'PROJECT' AND entity_id = $1 ORDER BY created_at DESC`,
      [projectId]
    ),
    pool.query(
      `SELECT * FROM activity_logs WHERE entity_type = 'PROJECT' AND entity_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [projectId]
    ),
  ]);

  // Dynamically refresh alert text for display accuracy against TODAY()
  const lineItems = itemsRes.rows.map((row) => ({
    ...row,
    computed_alert: computeLineItemAlert(
      row.execution_status,
      row.start_date,
      row.end_date
    ).alertText,
  }));

  return NextResponse.json({
    project: pRes.rows[0],
    lineItems,
    attachments: attRes.rows,
    activityLogs: logsRes.rows,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const projectId = Number(id);
  const existingRes = await pool.query(`SELECT * FROM projects WHERE id = $1`, [projectId]);
  if (existingRes.rowCount === 0) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  const existing = existingRes.rows[0];
  const body = await req.json();

  // Enforce Single-Donor rule if allocating or changing donor
  let donorId = existing.donor_id as number | null;
  let availabilityStatus = String(
    body.availabilityStatus || existing.availability_status
  ).toUpperCase();

  if (body.donorId !== undefined) {
    donorId = body.donorId ? Number(body.donorId) : null;
  } else if (body.donorName) {
    const dRes = await pool.query(
      `INSERT INTO donors (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [String(body.donorName).trim()]
    );
    donorId = dRes.rows[0].id;
  }

  if (donorId && availabilityStatus === "AVAILABLE") {
    availabilityStatus = "ONGOING";
  }

  // Only Admin can reassign an already-allocated project to a different donor
  if (
    existing.donor_id &&
    donorId &&
    existing.donor_id !== donorId &&
    authRes.user.role !== "ADMIN"
  ) {
    return NextResponse.json(
      {
        error:
          "Single-Donor Lock: Only Admin can reassign an already-allocated project to a different donor.",
      },
      { status: 403 }
    );
  }

  const ragStatus = body.ragStatus ? normalizeRagStatus(body.ragStatus) : existing.rag_status;

  const updated = await pool.query(
    `UPDATE projects SET
      donor_id = $1,
      availability_status = $2,
      execution_status = COALESCE($3, execution_status),
      rag_status = $4,
      rag_reason = COALESCE($5, rag_reason),
      renewal_status = COALESCE($6, renewal_status),
      cdo_checked = COALESCE($7, cdo_checked),
      beneficiaries_count = COALESCE($8, beneficiaries_count),
      approved_budget_inr = COALESCE($9, approved_budget_inr),
      utilized_budget_inr = COALESCE($10, utilized_budget_inr),
      partnership_manager = COALESCE($11, partnership_manager),
      project_lead = COALESCE($12, project_lead),
      remarks = COALESCE($13, remarks),
      updated_at = NOW()
     WHERE id = $14
     RETURNING *`,
    [
      donorId,
      availabilityStatus,
      body.executionStatus ?? null,
      ragStatus,
      body.ragReason ?? null,
      body.renewalStatus ?? null,
      body.cdoChecked ?? null,
      body.beneficiariesCount !== undefined ? Number(body.beneficiariesCount) : null,
      body.approvedBudgetInr !== undefined ? Number(body.approvedBudgetInr) : null,
      body.utilizedBudgetInr !== undefined ? Number(body.utilizedBudgetInr) : null,
      body.partnershipManager ?? null,
      body.projectLead ?? null,
      body.remarks ?? null,
      projectId,
    ]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('PROJECT', $1, $2, $3, $4, 'PROJECT_UPDATED', $5)`,
    [
      projectId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      body.auditNote ||
        `Updated project "${existing.project_name} (${existing.location_name})" — Status: ${availabilityStatus}, RAG: ${ragStatus}.`,
    ]
  );

  return NextResponse.json({ project: updated.rows[0] });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const projectId = Number(id);
  const res = await pool.query(`DELETE FROM projects WHERE id = $1 RETURNING project_code, project_name`, [
    projectId,
  ]);
  if (res.rowCount === 0) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('ADMIN', $1, $2, $3, $4, 'PROJECT_DELETED', $5)`,
    [
      projectId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Deleted project ${res.rows[0].project_code} (${res.rows[0].project_name}).`,
    ]
  );

  return NextResponse.json({ deleted: true });
}
