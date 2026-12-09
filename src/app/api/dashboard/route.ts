import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/rbac";

export async function GET() {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const [verticalSummary, renewalSummary, inquirySummary, recentLogs, ruralStats] =
    await Promise.all([
      pool.query(`
        SELECT
          v.id,
          v.slug,
          v.name,
          v.code,
          v.lead_name,
          COUNT(p.id) FILTER (WHERE p.availability_status <> 'AVAILABLE')::int AS total_projects,
          COUNT(p.id) FILTER (WHERE p.availability_status = 'AVAILABLE')::int AS available_projects,
          COALESCE(SUM(p.beneficiaries_count) FILTER (WHERE p.availability_status <> 'AVAILABLE'), 0)::int AS total_beneficiaries,
          COUNT(p.id) FILTER (WHERE p.availability_status <> 'AVAILABLE' AND p.rag_status = 'Red')::int AS red_count,
          COUNT(p.id) FILTER (WHERE p.availability_status <> 'AVAILABLE' AND p.rag_status = 'Amber')::int AS amber_count,
          COUNT(p.id) FILTER (WHERE p.availability_status <> 'AVAILABLE' AND p.rag_status = 'Green')::int AS green_count,
          COUNT(p.id) FILTER (WHERE p.availability_status <> 'AVAILABLE' AND p.rag_status = 'Completed')::int AS completed_count,
          COALESCE(SUM(p.approved_budget_inr) FILTER (WHERE p.availability_status <> 'AVAILABLE'), 0)::float8 AS approved_budget_inr,
          COALESCE(SUM(p.utilized_budget_inr) FILTER (WHERE p.availability_status <> 'AVAILABLE'), 0)::float8 AS utilized_budget_inr
        FROM verticals v
        LEFT JOIN projects p ON p.vertical_id = v.id
        GROUP BY v.id
        ORDER BY v.sort_order ASC
      `),
      pool.query(`
        SELECT
          renewal_status,
          COUNT(*)::int AS count
        FROM projects
        WHERE availability_status <> 'AVAILABLE'
        GROUP BY renewal_status
        ORDER BY count DESC
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_inquiries,
          COUNT(*) FILTER (WHERE status = 'SUBMITTED_TO_OPS')::int AS awaiting_ops,
          COUNT(*) FILTER (WHERE status = 'QUOTATION_SHARED')::int AS quotation_shared,
          COUNT(*) FILTER (WHERE status = 'DONOR_APPROVED')::int AS ready_to_convert,
          COUNT(*) FILTER (WHERE status = 'CONVERTED_TO_PROJECT')::int AS converted
        FROM donor_inquiries
      `),
      pool.query(`
        SELECT id, entity_type, entity_id, actor_name, actor_role, action, message, created_at
        FROM activity_logs
        ORDER BY created_at DESC
        LIMIT 15
      `),
      pool.query(`
        SELECT
          COUNT(DISTINCT p.id) FILTER (WHERE p.availability_status <> 'AVAILABLE')::int AS projects_count,
          COUNT(DISTINCT p.id) FILTER (WHERE p.availability_status = 'AVAILABLE')::int AS available_count,
          COUNT(DISTINCT p.donor_id) FILTER (WHERE p.donor_id IS NOT NULL)::int AS donor_count,
          COALESCE(SUM(p.beneficiaries_count) FILTER (WHERE p.availability_status <> 'AVAILABLE'), 0)::int AS beneficiaries,
          COUNT(li.id)::int AS total_line_items,
          COUNT(li.id) FILTER (WHERE li.execution_status = 'Completed')::int AS completed_line_items,
          COUNT(li.id) FILTER (WHERE li.computed_alert LIKE 'RED%')::int AS red_line_items,
          COUNT(li.id) FILTER (WHERE li.computed_alert LIKE 'AMBER%')::int AS amber_line_items
        FROM projects p
        JOIN verticals v ON v.id = p.vertical_id
        LEFT JOIN project_line_items li ON li.project_id = p.id
        WHERE v.slug = 'rural-development'
      `),
    ]);

  const totals = verticalSummary.rows.reduce(
    (acc, r) => ({
      totalProjects: acc.totalProjects + r.total_projects,
      availableProjects: acc.availableProjects + r.available_projects,
      totalBeneficiaries: acc.totalBeneficiaries + r.total_beneficiaries,
      redCount: acc.redCount + r.red_count,
      amberCount: acc.amberCount + r.amber_count,
      greenCount: acc.greenCount + r.green_count,
      completedCount: acc.completedCount + r.completed_count,
      approvedBudgetInr: acc.approvedBudgetInr + r.approved_budget_inr,
      utilizedBudgetInr: acc.utilizedBudgetInr + r.utilized_budget_inr,
    }),
    {
      totalProjects: 0,
      availableProjects: 0,
      totalBeneficiaries: 0,
      redCount: 0,
      amberCount: 0,
      greenCount: 0,
      completedCount: 0,
      approvedBudgetInr: 0,
      utilizedBudgetInr: 0,
    }
  );

  return NextResponse.json({
    totals,
    verticals: verticalSummary.rows,
    renewalBreakdown: renewalSummary.rows,
    inquiries: inquirySummary.rows[0],
    ruralStats: ruralStats.rows[0],
    recentActivity: recentLogs.rows,
  });
}
