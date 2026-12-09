import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { computeLineItemAlert } from "@/lib/rag-engine";
import { requireUser } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const { searchParams } = new URL(req.url);
  const donorId = searchParams.get("donorId");
  const verticalSlug = searchParams.get("verticalSlug");
  const projectId = searchParams.get("projectId");

  const conditions = [`p.availability_status <> 'AVAILABLE'`];
  const params: unknown[] = [];

  if (donorId && donorId !== "all") {
    params.push(Number(donorId));
    conditions.push(`p.donor_id = $${params.length}`);
  }
  if (verticalSlug && verticalSlug !== "all") {
    params.push(verticalSlug);
    conditions.push(`v.slug = $${params.length}`);
  }
  if (projectId) {
    params.push(Number(projectId));
    conditions.push(`p.id = $${params.length}`);
  }

  const projRes = await pool.query(
    `
    SELECT p.*, v.name AS vertical_name, v.slug AS vertical_slug, d.name AS donor_name
    FROM projects p
    JOIN verticals v ON v.id = p.vertical_id
    LEFT JOIN donors d ON d.id = p.donor_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY v.sort_order ASC, p.s_no ASC NULLS LAST, p.id ASC
  `,
    params
  );

  const ids = projRes.rows.map((p) => p.id);
  const itemsByProject = new Map<number, unknown[]>();
  if (ids.length > 0) {
    const liRes = await pool.query(
      `SELECT * FROM project_line_items WHERE project_id = ANY($1) ORDER BY sort_order ASC, id ASC`,
      [ids]
    );
    for (const li of liRes.rows) {
      const enriched = {
        ...li,
        computed_alert: computeLineItemAlert(li.execution_status, li.start_date, li.end_date).alertText,
      };
      const arr = itemsByProject.get(li.project_id) || [];
      arr.push(enriched);
      itemsByProject.set(li.project_id, arr);
    }
  }

  const projects = projRes.rows.map((p) => ({
    ...p,
    lineItems: itemsByProject.get(p.id) || [],
  }));

  const summary = {
    projectCount: projects.length,
    totalBeneficiaries: projects.reduce((s, p) => s + Number(p.beneficiaries_count || 0), 0),
    totalApprovedBudgetInr: projects.reduce((s, p) => s + Number(p.approved_budget_inr || 0), 0),
    totalUtilizedBudgetInr: projects.reduce((s, p) => s + Number(p.utilized_budget_inr || 0), 0),
    ragCounts: {
      Red: projects.filter((p) => p.rag_status === "Red").length,
      Amber: projects.filter((p) => p.rag_status === "Amber").length,
      Green: projects.filter((p) => p.rag_status === "Green").length,
      Completed: projects.filter((p) => p.rag_status === "Completed").length,
    },
  };

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    generatedBy: authRes.user.name,
    summary,
    projects,
  });
}
