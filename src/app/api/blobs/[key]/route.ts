import { NextRequest, NextResponse } from "next/server";
import { downloadArtifactBlob } from "@/lib/blob-storage";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const { key } = await context.params;
  const blobKey = decodeURIComponent(key);

  const attRes = await pool.query(
    `SELECT file_name, content_type FROM attachments WHERE blob_key = $1 LIMIT 1`,
    [blobKey]
  );
  const buffer = await downloadArtifactBlob(blobKey);
  if (!buffer) {
    return NextResponse.json({ error: "Blob artifact not found." }, { status: 404 });
  }

  const fileName = attRes.rows[0]?.file_name || "artifact";
  const contentType = attRes.rows[0]?.content_type || "application/octet-stream";

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
