import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const quotationId = Number(id);
  const body = await req.json();
  const status = String(body.status || "APPROVED_BY_DONOR");

  const updated = await pool.query(
    `UPDATE quotations SET status = $1, reviewed_by_name = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
    [status, authRes.user.name, quotationId]
  );
  if (updated.rowCount === 0) {
    return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
  }
  const q = updated.rows[0];

  if (status === "APPROVED_BY_DONOR") {
    await pool.query(
      `UPDATE donor_inquiries SET status = 'DONOR_APPROVED', updated_at = NOW() WHERE id = $1`,
      [q.inquiry_id]
    );
  } else if (status === "REVISION_REQUESTED") {
    await pool.query(
      `UPDATE donor_inquiries SET status = 'OPS_REVIEWING', updated_at = NOW() WHERE id = $1`,
      [q.inquiry_id]
    );
  }

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('QUOTATION', $1, $2, $3, $4, 'QUOTATION_REVIEWED', $5)`,
    [
      quotationId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Partnerships marked quotation ${q.quotation_code} as ${status}. ${body.note || ""}`.trim(),
    ]
  );

  return NextResponse.json({ quotation: q });
}
