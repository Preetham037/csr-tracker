import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { computeLineItemAlert } from "@/lib/rag-engine";
import { requireUser } from "@/lib/rbac";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireUser(["ADMIN", "PARTNERSHIP", "OPERATIONS"]);
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  const inquiryId = Number(id);
  const body = await req.json();

  const inqRes = await pool.query(
    `SELECT i.*, v.code AS vertical_code, d.name AS donor_name
     FROM donor_inquiries i
     JOIN verticals v ON v.id = i.vertical_id
     JOIN donors d ON d.id = i.donor_id
     WHERE i.id = $1`,
    [inquiryId]
  );
  if (inqRes.rowCount === 0) {
    return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
  }
  const inq = inqRes.rows[0];

  // Special workflow action: Convert Approved Inquiry + Quotation into a Single-Donor ONGOING Project
  if (body.action === "CONVERT_TO_PROJECT") {
    if (!["ADMIN", "PARTNERSHIP"].includes(authRes.user.role)) {
      return NextResponse.json(
        { error: "Only Partnership or Admin can convert donor-approved inquiries to active projects." },
        { status: 403 }
      );
    }

    const qRes = await pool.query(
      `SELECT * FROM quotations WHERE inquiry_id = $1 ORDER BY version DESC, id DESC LIMIT 1`,
      [inquiryId]
    );
    const quote = qRes.rows[0] || null;
    const targetProjectId = body.projectId
      ? Number(body.projectId)
      : quote?.project_id || inq.linked_project_id;

    let projectId: number;

    if (targetProjectId) {
      // Check project isn't already allocated to another donor! (Single-donor rule)
      const pCheck = await pool.query(
        `SELECT id, donor_id, project_code, project_name FROM projects WHERE id = $1`,
        [targetProjectId]
      );
      if (pCheck.rowCount === 0) {
        return NextResponse.json({ error: "Linked project not found." }, { status: 404 });
      }
      if (pCheck.rows[0].donor_id && pCheck.rows[0].donor_id !== inq.donor_id) {
        return NextResponse.json(
          { error: "Single-Donor Rule Violation: That project is already allocated to another donor." },
          { status: 409 }
        );
      }

      await pool.query(
        `UPDATE projects SET
          donor_id = $1,
          availability_status = 'ONGOING',
          execution_status = 'In-Progress',
          rag_status = 'Green',
          partnership_manager = $2,
          approved_budget_inr = COALESCE($3, approved_budget_inr),
          source_inquiry_id = $4,
          updated_at = NOW()
         WHERE id = $5`,
        [
          inq.donor_id,
          inq.created_by_name,
          quote ? Number(quote.total_amount_inr) : Number(inq.indicative_budget_inr || 0),
          inquiryId,
          targetProjectId,
        ]
      );
      projectId = targetProjectId;
    } else {
      const cntRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM projects`);
      const projectCode = `${inq.vertical_code}-${String((cntRes.rows[0].cnt as number) + 1).padStart(4, "0")}-${Date.now().toString().slice(-3)}`;
      const newProj = await pool.query(
        `INSERT INTO projects (
          project_code, vertical_id, donor_id, availability_status,
          project_name, location_name, district, state, beneficiaries_count,
          project_lead, partnership_manager, financial_year, mou_duration,
          project_type, execution_status, rag_status,
          estimated_budget_inr, approved_budget_inr, source_inquiry_id, created_by
        ) VALUES ($1,$2,$3,'ONGOING',$4,$5,$6,$7,$8,$9,$10,'2026-27',$11,'New','In-Progress','Green',$12,$12,$13,$14)
        RETURNING id`,
        [
          projectCode,
          inq.vertical_id,
          inq.donor_id,
          quote?.title || inq.title,
          quote?.proposed_location || inq.preferred_location || "TBD Location",
          quote?.proposed_district || null,
          quote?.proposed_state || "Telangana",
          quote?.estimated_beneficiaries || inq.target_beneficiaries || 0,
          quote?.submitted_by_name || inq.assigned_ops_name || "Operations Team",
          inq.created_by_name,
          inq.expected_duration || "12 Months",
          quote ? Number(quote.total_amount_inr) : Number(inq.indicative_budget_inr || 0),
          inquiryId,
          authRes.user.name,
        ]
      );
      projectId = newProj.rows[0].id as number;

      // Populate MoU line items from Quotation line items!
      const qItems = Array.isArray(quote?.line_items) ? quote.line_items : [];
      const start = inq.expected_start_date
        ? new Date(inq.expected_start_date).toISOString().slice(0, 10)
        : "2026-05-01";
      const end = "2027-03-31";
      for (let i = 0; i < qItems.length; i++) {
        const qi = qItems[i] as { item?: string; total?: number };
        const alert = computeLineItemAlert("Not Started", start, end);
        await pool.query(
          `INSERT INTO project_line_items (
            project_id, sort_order, title, start_date, end_date,
            execution_status, computed_alert, budget_inr, milestones, updated_by
          ) VALUES ($1,$2,$3,$4,$5,'Not Started',$6,$7,'{}'::jsonb,$8)`,
          [
            projectId,
            i + 1,
            qi.item || `Deliverable ${i + 1}`,
            start,
            end,
            alert.alertText,
            Number(qi.total || 0),
            authRes.user.name,
          ]
        );
      }
    }

    await pool.query(
      `UPDATE donor_inquiries SET status = 'CONVERTED_TO_PROJECT', linked_project_id = $1, updated_at = NOW() WHERE id = $2`,
      [projectId, inquiryId]
    );
    if (quote) {
      await pool.query(
        `UPDATE quotations SET status = 'APPROVED_BY_DONOR', project_id = $1, reviewed_by_name = $2, updated_at = NOW() WHERE id = $3`,
        [projectId, authRes.user.name, quote.id]
      );
    }

    await pool.query(
      `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
       VALUES ('PROJECT', $1, $2, $3, $4, 'INQUIRY_CONVERTED', $5)`,
      [
        projectId,
        authRes.user.id,
        authRes.user.name,
        authRes.user.role,
        `Converted donor-approved inquiry ${inq.inquiry_code} (${inq.donor_name}) into active single-donor project #${projectId}.`,
      ]
    );

    return NextResponse.json({ converted: true, projectId });
  }

  const nextStatus = body.status || inq.status;
  const updated = await pool.query(
    `UPDATE donor_inquiries SET
      status = $1,
      assigned_ops_name = COALESCE($2, assigned_ops_name),
      linked_project_id = COALESCE($3, linked_project_id),
      updated_at = NOW()
     WHERE id = $4 RETURNING *`,
    [
      nextStatus,
      body.assignedOpsName ?? null,
      body.linkedProjectId ? Number(body.linkedProjectId) : null,
      inquiryId,
    ]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('INQUIRY', $1, $2, $3, $4, 'INQUIRY_STATUS_UPDATED', $5)`,
    [
      inquiryId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Updated ${inq.inquiry_code} status → ${nextStatus}.`,
    ]
  );

  return NextResponse.json({ inquiry: updated.rows[0] });
}
