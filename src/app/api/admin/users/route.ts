import { NextRequest, NextResponse } from "next/server";
import { auth, type AppRole } from "@/lib/auth";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET() {
  const authRes = await requireUser(["ADMIN"]);
  if (!authRes.ok) return authRes.response;

  const [usersRes, logsRes] = await Promise.all([
    pool.query(`
      SELECT id, name, email, role, department, "verticalSlug" AS vertical_slug, "createdAt" AS created_at
      FROM "user"
      ORDER BY "createdAt" ASC
    `),
    pool.query(`
      SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 50
    `),
  ]);

  return NextResponse.json({ users: usersRes.rows, auditLogs: logsRes.rows });
}

export async function POST(req: NextRequest) {
  const authRes = await requireUser(["ADMIN"]);
  if (!authRes.ok) return authRes.response;

  const body = await req.json();
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "Nirmaan@2026");
  const role = String(body.role || "PARTNERSHIP").toUpperCase() as AppRole;
  const department = String(body.department || "General");
  const verticalSlug = String(body.verticalSlug || "all");

  if (!name || !email) {
    return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
  }
  if (!["ADMIN", "PARTNERSHIP", "OPERATIONS"].includes(role)) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  await auth.api.signUpEmail({
    body: { name, email, password, role, department, verticalSlug },
  });

  await pool.query(
    `INSERT INTO activity_logs (entity_type, actor_id, actor_name, actor_role, action, message)
     VALUES ('ADMIN', $1, $2, $3, 'USER_CREATED', $4)`,
    [authRes.user.id, authRes.user.name, authRes.user.role, `Provisioned user ${name} (${email}) with role ${role}.`]
  );

  return NextResponse.json({ created: true }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const authRes = await requireUser(["ADMIN"]);
  if (!authRes.ok) return authRes.response;

  const body = await req.json();
  const userId = String(body.userId || "");
  const role = String(body.role || "").toUpperCase();
  if (!userId || !["ADMIN", "PARTNERSHIP", "OPERATIONS"].includes(role)) {
    return NextResponse.json({ error: "Valid userId and role are required." }, { status: 400 });
  }

  await pool.query(
    `UPDATE "user" SET role = $1, department = COALESCE($2, department), "verticalSlug" = COALESCE($3, "verticalSlug") WHERE id = $4`,
    [role, body.department ?? null, body.verticalSlug ?? null, userId]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, actor_id, actor_name, actor_role, action, message)
     VALUES ('ADMIN', $1, $2, $3, 'ROLE_UPDATED', $4)`,
    [authRes.user.id, authRes.user.name, authRes.user.role, `Changed role for user ${userId} to ${role}.`]
  );

  return NextResponse.json({ updated: true });
}
