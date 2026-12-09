import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET() {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const result = await pool.query(`
    SELECT
      d.id,
      d.name,
      d.sector,
      d.contact_name,
      d.contact_email,
      d.contact_phone,
      d.communication_channel,
      d.notes,
      COUNT(p.id)::int AS project_count,
      COALESCE(SUM(p.beneficiaries_count), 0)::int AS total_beneficiaries,
      COALESCE(SUM(p.approved_budget_inr), 0)::float8 AS total_budget_inr,
      ARRAY_REMOVE(ARRAY_AGG(DISTINCT v.name), NULL) AS verticals
    FROM donors d
    LEFT JOIN projects p ON p.donor_id = d.id
    LEFT JOIN verticals v ON v.id = p.vertical_id
    GROUP BY d.id
    ORDER BY project_count DESC, d.name ASC
  `);

  return NextResponse.json({ donors: result.rows });
}

export async function POST(req: NextRequest) {
  const authRes = await requireUser(["ADMIN", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const body = await req.json();
  const name = String(body.name || "").trim();
  if (!name) {
    return NextResponse.json({ error: "Donor name is required." }, { status: 400 });
  }

  const res = await pool.query(
    `INSERT INTO donors (name, sector, contact_name, contact_email, contact_phone, communication_channel, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (name) DO UPDATE SET
       sector = COALESCE(EXCLUDED.sector, donors.sector),
       contact_name = COALESCE(EXCLUDED.contact_name, donors.contact_name),
       contact_email = COALESCE(EXCLUDED.contact_email, donors.contact_email),
       contact_phone = COALESCE(EXCLUDED.contact_phone, donors.contact_phone),
       notes = COALESCE(EXCLUDED.notes, donors.notes)
     RETURNING *`,
    [
      name,
      body.sector || null,
      body.contactName || null,
      body.contactEmail || null,
      body.contactPhone || null,
      body.communicationChannel || "Email / Phone",
      body.notes || null,
    ]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ('DONOR', $1, $2, $3, $4, 'DONOR_SAVED', $5)`,
    [
      res.rows[0].id,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Saved donor profile "${name}" (${body.communicationChannel || "Email / Phone"}).`,
    ]
  );

  return NextResponse.json({ donor: res.rows[0] }, { status: 201 });
}
