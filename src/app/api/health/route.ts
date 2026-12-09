import { NextResponse } from "next/server";
import { checkBlobStorageHealth } from "@/lib/blob-storage";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    await pool.query("SELECT 1");
    const blobStatus = await checkBlobStorageHealth();
    return NextResponse.json({
      status: "ok",
      database: "postgresql-connected",
      blobStorage: blobStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { status: "error", error: (error as Error).message },
      { status: 500 }
    );
  }
}
