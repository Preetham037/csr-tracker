import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET() {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const [inqRes, qtnRes] = await Promise.all([
    pool.query(`
      SELECT
        i.*,
        d.name AS donor_name,
        d.contact_email AS donor_email,
        d.contact_phone AS donor_phone,
        v.name AS vertical_name,
        v.slug AS vertical_slug,
        v.code AS vertical_code,
        p.project_code AS linked_project_code,
        p.project_name AS linked_project_name,
        p.location_name AS linked_location_name
      FROM donor_inquiries i
      JOIN donors d ON d.id = i.donor_id
      JOIN verticals v ON v.id = i.vertical_id
      LEFT JOIN projects p ON p.id = i.linked_project_id
      ORDER BY i.created_at DESC
    `),
    pool.query(`
      SELECT q.*, p.project_code, p.project_name
      FROM quotations q
      LEFT JOIN projects p ON p.id = q.project_id
      ORDER BY q.created_at DESC
    `),
  ]);

  const qtnByInquiry = new Map<number, typeof qtnRes.rows>();
  for (const q of qtnRes.rows) {
    const arr = qtnByInquiry.get(q.inquiry_id) || [];
    arr.push(q);
    qtnByInquiry.set(q.inquiry_id, arr);
  }

  const inquiries = inqRes.rows.map((inq) => ({
    ...inq,
    quotations: qtnByInquiry.get(inq.id) || [],
  }));

  return NextResponse.json({ inquiries });
}

export async function POST(req: NextRequest) {
  const authRes = await requireUser(["ADMIN", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const body = await req.json();
  const donorName = String(body.donorName || "").trim();
  const title = String(body.title || "").trim();
  const summary = String(body.donorContactSummary || "").trim();
  const verticalSlug = String(body.verticalSlug || "rural-development");

  if (!donorName || !title || !summary) {
    return NextResponse.json(
      { error: "Donor Name, Requirement Title, and Donor Communication Summary are required." },
      { status: 400 }
    );
  }

  const vRes = await pool.query(`SELECT id, lead_name FROM verticals WHERE slug = $1`, [verticalSlug]);
  if (vRes.rowCount === 0) {
    return NextResponse.json({ error: "Invalid vertical selected." }, { status: 400 });
  }

  const dRes = await pool.query(
    `INSERT INTO donors (name, contact_email, contact_phone, communication_channel)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (name) DO UPDATE SET
       contact_email = COALESCE(EXCLUDED.contact_email, donors.contact_email),
       contact_phone = COALESCE(EXCLUDED.contact_phone, donors.contact_phone)
     RETURNING id`,
    [
      donorName,
      body.donorEmail || null,
      body.donorPhone || null,
      body.donorChannel || "Email",
    ]
  );

  const cntRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM donor_inquiries`);
  const code = `INQ-2026-${String((cntRes.rows[0].cnt as number) + 1).padStart(3, "0")}`;

  const inserted = await pool.query(
    `INSERT INTO donor_inquiries (
      inquiry_code, donor_id, vertical_id, title, donor_channel,
      donor_contact_summary, preferred_location, target_beneficiaries,
      indicative_budget_inr, expected_start_date, expected_duration,
      status, linked_project_id, created_by_id, created_by_name, assigned_ops_name
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'SUBMITTED_TO_OPS',$12,$13,$14,$15)
    RETURNING *`,
    [
      code,
      dRes.rows[0].id,
      vRes.rows[0].id,
      title,
      body.donorChannel || "Email",
      summary,
      body.preferredLocation || null,
      Number(body.targetBeneficiaries || 0),
      Number(body.indicativeBudgetInr || 0),
      body.expectedStartDate || null,
      body.expectedDuration || "12 Months",
      body.linkedProjectId ? Number(body.linkedProjectId) : null,
      authRes.user.id,
      authRes.user.name,
      vRes.rows[0].lead_name || "Operations Team",
    ]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('INQUIRY', $1, $2, $3, $4, 'INQUIRY_CREATED', $5)`,
    [
      inserted.rows[0].id,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Logged donor ${body.donorChannel || "Email"} requirement "${title}" for ${donorName} → sent to Operations.`,
    ]
  );

  return NextResponse.json({ inquiry: inserted.rows[0] }, { status: 201 });
}
