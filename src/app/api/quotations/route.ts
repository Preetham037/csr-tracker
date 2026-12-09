import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS"]);
  if (!authRes.ok) return authRes.response;

  const body = await req.json();
  const inquiryId = Number(body.inquiryId);
  const title = String(body.title || "").trim();
  const lineItems = Array.isArray(body.lineItems) ? body.lineItems : [];

  if (!inquiryId || !title) {
    return NextResponse.json(
      { error: "Inquiry ID and Quotation Title are required." },
      { status: 400 }
    );
  }

  const totalAmount =
    body.totalAmountInr !== undefined && Number(body.totalAmountInr) > 0
      ? Number(body.totalAmountInr)
      : lineItems.reduce((sum: number, x: { total?: number; unitCost?: number; qty?: number }) => {
          const t = Number(x.total ?? Number(x.unitCost || 0) * Number(x.qty || 1));
          return sum + (Number.isFinite(t) ? t : 0);
        }, 0);

  const verRes = await pool.query(
    `SELECT COALESCE(MAX(version), 0)::int AS max_ver FROM quotations WHERE inquiry_id = $1`,
    [inquiryId]
  );
  const cntRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM quotations`);
  const code = `QTN-2026-${String((cntRes.rows[0].cnt as number) + 1).padStart(3, "0")}`;

  const inserted = await pool.query(
    `INSERT INTO quotations (
      quotation_code, inquiry_id, project_id, version, title,
      proposed_location, proposed_district, proposed_state,
      estimated_beneficiaries, total_amount_inr, line_items,
      ground_notes, status, submitted_by_id, submitted_by_name
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'SUBMITTED_TO_PARTNERSHIP',$13,$14)
    RETURNING *`,
    [
      code,
      inquiryId,
      body.projectId ? Number(body.projectId) : null,
      (verRes.rows[0].max_ver as number) + 1,
      title,
      body.proposedLocation || null,
      body.proposedDistrict || null,
      body.proposedState || "Telangana",
      Number(body.estimatedBeneficiaries || 0),
      totalAmount,
      JSON.stringify(lineItems),
      body.groundNotes || null,
      authRes.user.id,
      authRes.user.name,
    ]
  );

  await pool.query(
    `UPDATE donor_inquiries SET status = 'QUOTATION_SHARED', linked_project_id = COALESCE($1, linked_project_id), assigned_ops_name = $2, updated_at = NOW() WHERE id = $3`,
    [body.projectId ? Number(body.projectId) : null, authRes.user.name, inquiryId]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('QUOTATION', $1, $2, $3, $4, 'QUOTATION_SUBMITTED', $5)`,
    [
      inserted.rows[0].id,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Operations submitted quotation ${code} ("${title}", ₹${totalAmount.toLocaleString("en-IN")}) to Partnerships.`,
    ]
  );

  return NextResponse.json({ quotation: inserted.rows[0] }, { status: 201 });
}
