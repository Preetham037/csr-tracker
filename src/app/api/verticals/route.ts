import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET() {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const result = await pool.query(`
    SELECT id, slug, name, code, description, lead_name, sort_order
    FROM verticals
    ORDER BY sort_order ASC
  `);
  return NextResponse.json({ verticals: result.rows });
}
