import { NextRequest, NextResponse } from "next/server";
import { uploadArtifactBlob } from "@/lib/blob-storage";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const { searchParams } = new URL(req.url);
  const entityType = searchParams.get("entityType") || "PROJECT";
  const entityId = Number(searchParams.get("entityId") || 0);

  const res = await pool.query(
    `SELECT * FROM attachments WHERE entity_type = $1 AND entity_id = $2 ORDER BY created_at DESC`,
    [entityType, entityId]
  );
  return NextResponse.json({ attachments: res.rows });
}

export async function POST(req: NextRequest) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const formData = await req.formData();
  const file = formData.get("file");
  const entityType = String(formData.get("entityType") || "PROJECT").toUpperCase();
  const entityId = Number(formData.get("entityId") || 0);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const blobKey = `${entityType.toLowerCase()}/${entityId}/${Date.now()}-${safeName}`;
  const stored = await uploadArtifactBlob(
    blobKey,
    buffer,
    file.type || "application/octet-stream"
  );

  const inserted = await pool.query(
    `INSERT INTO attachments (
      entity_type, entity_id, file_name, content_type, size_bytes, blob_key, blob_url, uploaded_by_name
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [
      entityType,
      entityId,
      file.name,
      file.type || "application/octet-stream",
      buffer.length,
      stored.blobKey,
      `/api/blobs/${encodeURIComponent(stored.blobKey)}`,
      authRes.user.name,
    ]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, entity_id, actor_id, actor_name, actor_role, action, message)
     VALUES ($1, $2, $3, $4, $5, 'ATTACHMENT_UPLOADED', $6)`,
    [
      entityType,
      entityId,
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Uploaded "${file.name}" (${Math.round(buffer.length / 1024)} KB) via ${stored.provider}.`,
    ]
  );

  return NextResponse.json({ attachment: inserted.rows[0], provider: stored.provider }, { status: 201 });
}
