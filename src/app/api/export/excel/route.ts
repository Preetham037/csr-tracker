import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { pool } from "@/lib/db";
import { computeLineItemAlert } from "@/lib/rag-engine";
import { requireUser } from "@/lib/rbac";

const MONTH_COLUMNS = [
  "2025-04", "2025-05", "2025-06", "2025-07", "2025-08", "2025-09",
  "2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03",
];

export async function GET(req: NextRequest) {
  const authRes = await requireUser();
  if (!authRes.ok) return authRes.response;

  const { searchParams } = new URL(req.url);
  const verticalSlug = searchParams.get("verticalSlug") || "rural-development";
  const donorId = searchParams.get("donorId");

  const conditions = [`p.availability_status <> 'AVAILABLE'`];
  const params: unknown[] = [];

  if (verticalSlug !== "all") {
    params.push(verticalSlug);
    conditions.push(`v.slug = $${params.length}`);
  }
  if (donorId && donorId !== "all") {
    params.push(Number(donorId));
    conditions.push(`p.donor_id = $${params.length}`);
  }

  const projRes = await pool.query(
    `
    SELECT p.*, v.name AS vertical_name, d.name AS donor_name
    FROM projects p
    JOIN verticals v ON v.id = p.vertical_id
    LEFT JOIN donors d ON d.id = p.donor_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY v.sort_order ASC, p.s_no ASC NULLS LAST, p.id ASC
  `,
    params
  );

  const ids = projRes.rows.map((r) => r.id);
  const itemsByProject = new Map<number, Array<Record<string, unknown>>>();
  if (ids.length > 0) {
    const liRes = await pool.query(
      `SELECT * FROM project_line_items WHERE project_id = ANY($1) ORDER BY sort_order ASC, id ASC`,
      [ids]
    );
    for (const li of liRes.rows) {
      const arr = itemsByProject.get(li.project_id) || [];
      arr.push(li);
      itemsByProject.set(li.project_id, arr);
    }
  }

  // Sheet 1: Dashboard (matches Nirmaan's "Rural Devt - Dashboard" format)
  const dashRows: unknown[][] = [[
    "S. No", "Donor", "Project Name", "Project Location", "District", "State",
    "No of Beneficiaries", "Vertical Lead", "Project Lead", "Partnership Manager",
    "Finance POC", "Started Financial Year", "Project MoU Duration",
    "Type(New/Renewal/Multi Year)", "Status", "Checked as per MoU/Approved proposal by CDO Team",
    "Project Renewal Status 2026-27", "Approved Budget (INR)", "Utilized Budget (INR)", "Remarks",
  ]];

  // Sheet 2: Detailed Projects (matches Nirmaan's "Rural Devt - Detailed Projects" grouped format)
  const detRows: unknown[][] = [[
    "S. No", "Donor", "Project Name", "Village / Location Name", "District", "State",
    "Project Lead", "RAG Status", "Project line items as per the MoU", "Computed Alert",
    "Start Date", "End Date", "Execution Status", "Status as on today", ...MONTH_COLUMNS,
  ]];

  projRes.rows.forEach((p, idx) => {
    const sno = p.s_no || idx + 1;
    dashRows.push([
      sno,
      p.donor_name || "",
      p.project_name,
      p.location_name,
      p.district || "",
      p.state || "",
      p.beneficiaries_count || 0,
      p.vertical_lead || "",
      p.project_lead || "",
      p.partnership_manager || "",
      p.finance_poc || "",
      p.financial_year || "",
      p.mou_duration || "",
      p.project_type || "",
      p.execution_status || "",
      p.cdo_checked || "",
      p.renewal_status || "",
      Number(p.approved_budget_inr || 0),
      Number(p.utilized_budget_inr || 0),
      p.remarks || "",
    ]);

    const items = itemsByProject.get(p.id) || [];
    if (items.length === 0) {
      detRows.push([
        sno, p.donor_name || "", p.project_name, p.location_name,
        p.district || "", p.state || "", p.project_lead || "", p.rag_status,
        "(No line items recorded yet)", "", "", "", p.execution_status, p.remarks || "",
      ]);
    } else {
      items.forEach((li, liIdx) => {
        const alert = computeLineItemAlert(
          String(li.execution_status || "Not Started"),
          li.start_date as string | Date | null,
          li.end_date as string | Date | null
        ).alertText;
        const milestones = (li.milestones || {}) as Record<string, string>;
        const monthCells = MONTH_COLUMNS.map((m) => milestones[m] || "");
        detRows.push([
          liIdx === 0 ? sno : null,
          liIdx === 0 ? p.donor_name || "" : null,
          liIdx === 0 ? p.project_name : null,
          liIdx === 0 ? p.location_name : null,
          liIdx === 0 ? p.district || "" : null,
          liIdx === 0 ? p.state || "" : null,
          liIdx === 0 ? p.project_lead || "" : null,
          liIdx === 0 ? p.rag_status : null,
          li.title,
          alert,
          li.start_date ? new Date(li.start_date as string).toISOString().slice(0, 10) : "",
          li.end_date ? new Date(li.end_date as string).toISOString().slice(0, 10) : "",
          li.execution_status,
          li.status_notes || "",
          ...monthCells,
        ]);
      });
    }
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dashRows), "Dashboard");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detRows), "Detailed Projects");

  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  const filename = `Nirmaan_${verticalSlug}_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
