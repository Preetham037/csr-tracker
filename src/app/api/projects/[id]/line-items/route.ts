import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import {
  computeLineItemAlert,
  normalizeExecutionStatus,
  rollupProjectRag,
} from "@/lib/rag-engine";
import { requireUser } from "@/lib/rbac";

async function syncProjectRagFromItems(projectId: number) {
  const items = await pool.query(
    `SELECT execution_status, start_date, end_date FROM project_line_items WHERE project_id = $1`,
    [projectId]
  );
  if (items.rowCount === 0) return;
  const newRag = rollupProjectRag(
    items.rows.map((r) => ({
      executionStatus: r.execution_status,
      startDate: r.start_date,
      endDate: r.end_date,
    }))
  );
  const execStatus = newRag === "Completed" ? "Completed" : "In-Progress";
  const availStatus = newRag === "Completed" ? "COMPLETED" : undefined;
  await pool.query(
    `UPDATE projects SET
      rag_status = $1,
      execution_status = $2,
      availability_status = COALESCE($3, availability_status),
      updated_at = NOW()
     WHERE id = $4 AND availability_status <> 'AVAILABLE'`,
    [newRag, execStatus, availStatus ?? null, projectId]
  );
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const projectId = Number(id);
  const body = await req.json();

  const title = String(body.title || "").trim();
  if (!title) {
    return NextResponse.json({ error: "Line item title is required." }, { status: 400 });
  }

  const exec = normalizeExecutionStatus(body.executionStatus || "Not Started");
  const alert = computeLineItemAlert(exec, body.startDate, body.endDate);

  const countRes = await pool.query(
    `SELECT COALESCE(MAX(sort_order), 0)::int AS max_sort FROM project_line_items WHERE project_id = $1`,
    [projectId]
  );

  const inserted = await pool.query(
    `INSERT INTO project_line_items (
      project_id, sort_order, title, start_date, end_date,
      execution_status, computed_alert, status_notes, budget_inr, milestones, updated_by
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      projectId,
      (countRes.rows[0].max_sort as number) + 1,
      title,
      body.startDate || null,
      body.endDate || null,
      exec,
      alert.alertText,
      body.statusNotes || null,
      Number(body.budgetInr || 0),
      JSON.stringify(body.milestones || {}),
      authRes.user.name,
    ]
  );

  if (body.autoRollupRag !== false) {
    await syncProjectRagFromItems(projectId);
  }

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('PROJECT', $1, $2, $3, $4, 'LINE_ITEM_ADDED', $5)`,
    [
      projectId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Added MoU line item "${title}" (${exec}).`,
    ]
  );

  return NextResponse.json({ lineItem: inserted.rows[0] }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const projectId = Number(id);
  const body = await req.json();
  const lineItemId = Number(body.lineItemId);

  const existingRes = await pool.query(
    `SELECT * FROM project_line_items WHERE id = $1 AND project_id = $2`,
    [lineItemId, projectId]
  );
  if (existingRes.rowCount === 0) {
    return NextResponse.json({ error: "Line item not found." }, { status: 404 });
  }
  const existing = existingRes.rows[0];

  const exec =
    body.executionStatus !== undefined
      ? normalizeExecutionStatus(body.executionStatus)
      : normalizeExecutionStatus(existing.execution_status);
  const startDate = body.startDate !== undefined ? body.startDate || null : existing.start_date;
  const endDate = body.endDate !== undefined ? body.endDate || null : existing.end_date;

  let milestones = (existing.milestones || {}) as Record<string, string>;
  if (body.milestones && typeof body.milestones === "object") {
    milestones = { ...milestones, ...body.milestones };
    // Remove empty keys
    for (const k of Object.keys(milestones)) {
      if (!milestones[k] || !String(milestones[k]).trim()) {
        delete milestones[k];
      }
    }
  }

  const alert = computeLineItemAlert(exec, startDate, endDate);

  const updated = await pool.query(
    `UPDATE project_line_items SET
      title = COALESCE($1, title),
      start_date = $2,
      end_date = $3,
      execution_status = $4,
      computed_alert = $5,
      status_notes = COALESCE($6, status_notes),
      budget_inr = COALESCE($7, budget_inr),
      milestones = $8,
      updated_by = $9,
      updated_at = NOW()
     WHERE id = $10 AND project_id = $11
     RETURNING *`,
    [
      body.title ?? null,
      startDate,
      endDate,
      exec,
      alert.alertText,
      body.statusNotes !== undefined ? body.statusNotes : null,
      body.budgetInr !== undefined ? Number(body.budgetInr) : null,
      JSON.stringify(milestones),
      authRes.user.name,
      lineItemId,
      projectId,
    ]
  );

  if (body.autoRollupRag !== false) {
    await syncProjectRagFromItems(projectId);
  }

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('PROJECT', $1, $2, $3, $4, 'LINE_ITEM_UPDATED', $5)`,
    [
      projectId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Updated line item "${updated.rows[0].title}" → ${exec} (${alert.alertText}).`,
    ]
  );

  return NextResponse.json({ lineItem: updated.rows[0] });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const projectId = Number(id);
  const { searchParams } = new URL(req.url);
  const lineItemId = Number(searchParams.get("lineItemId"));

  const res = await pool.query(
    `DELETE FROM project_line_items WHERE id = $1 AND project_id = $2 RETURNING title`,
    [lineItemId, projectId]
  );
  if (res.rowCount === 0) {
    return NextResponse.json({ error: "Line item not found." }, { status: 404 });
  }

  await syncProjectRagFromItems(projectId);
  return NextResponse.json({ deleted: true });
}
