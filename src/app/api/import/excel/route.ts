import { NextRequest, NextResponse } from "next/server";
import { uploadArtifactBlob } from "@/lib/blob-storage";
import { pool } from "@/lib/db";
import { parseNirmaanWorkbook } from "@/lib/excel-parser";
import { requireUser } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  const authRes = await requireUser(["ADMIN", "OPERATIONS", "PARTNERSHIP"]);
  if (!authRes.ok) return authRes.response;

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") || "preview";

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please attach an .xlsx or .xls workbook." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const parsed = parseNirmaanWorkbook(buffer);

  if (mode === "preview") {
    return NextResponse.json({
      fileName: file.name,
      sizeBytes: buffer.length,
      detectedSheets: parsed.detectedSheets,
      verticalsMatched: parsed.verticalsMatched,
      projectCount: parsed.projects.length,
      totalLineItems: parsed.totalLineItems,
      totalMilestones: parsed.totalMilestones,
      warnings: parsed.warnings.slice(0, 15),
      sampleProjects: parsed.projects.map((p, index) => ({
        index,
        verticalName: p.verticalName,
        donor: p.donor,
        projectName: p.projectName,
        locationName: p.locationName,
        district: p.district,
        state: p.state,
        beneficiariesCount: p.beneficiariesCount,
        ragStatus: p.ragStatus,
        lineItemCount: p.lineItems.length,
        milestoneCount: p.lineItems.reduce(
          (sum, li) => sum + Object.keys(li.milestones).length,
          0
        ),
      })),
    });
  }

  let excludedIndices: number[] = [];
  const rawExcluded = formData.get("excludedIndices");
  if (typeof rawExcluded === "string" && rawExcluded.trim()) {
    try {
      const parsedExcluded = JSON.parse(rawExcluded);
      if (Array.isArray(parsedExcluded)) {
        excludedIndices = parsedExcluded.filter((n): n is number => typeof n === "number");
      }
    } catch {
      return NextResponse.json({ error: "Invalid excludedIndices payload." }, { status: 400 });
    }
  }

  const excludedSet = new Set(excludedIndices);
  const projectsToImport = parsed.projects.filter((_, idx) => !excludedSet.has(idx));
  if (projectsToImport.length === 0) {
    return NextResponse.json(
      { error: "No records remaining to save. Keep at least one record or discard changes." },
      { status: 400 }
    );
  }

  // Commit mode: store original Excel file in Azure Blob / Azurite & upsert PostgreSQL
  const blobKey = `imports/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const storedBlob = await uploadArtifactBlob(
    blobKey,
    buffer,
    file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  const vRows = await pool.query(`SELECT id, slug, code FROM verticals`);
  const verticalBySlug = new Map<string, { id: number; code: string }>();
  for (const v of vRows.rows) verticalBySlug.set(v.slug, { id: v.id, code: v.code });

  let createdProjects = 0;
  let updatedProjects = 0;
  let importedLineItems = 0;

  for (const p of projectsToImport) {
    const vInfo = verticalBySlug.get(p.verticalSlug);
    if (!vInfo) continue;

    const dRes = await pool.query(
      `INSERT INTO donors (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [p.donor]
    );
    const donorId = dRes.rows[0].id as number;

    const existing = await pool.query(
      `SELECT id FROM projects
       WHERE vertical_id = $1 AND donor_id = $2
         AND LOWER(location_name) = LOWER($3)
         AND LOWER(project_name) = LOWER($4)
       LIMIT 1`,
      [vInfo.id, donorId, p.locationName, p.projectName]
    );

    const availStatus = p.ragStatus === "Completed" ? "COMPLETED" : "ONGOING";
    let projectId: number;

    if (existing.rowCount && existing.rowCount > 0) {
      projectId = existing.rows[0].id as number;
      await pool.query(
        `UPDATE projects SET
          district = COALESCE($1, district),
          state = COALESCE($2, state),
          beneficiaries_count = CASE WHEN $3 > 0 THEN $3 ELSE beneficiaries_count END,
          vertical_lead = COALESCE($4, vertical_lead),
          project_lead = COALESCE($5, project_lead),
          partnership_manager = COALESCE($6, partnership_manager),
          finance_poc = COALESCE($7, finance_poc),
          financial_year = COALESCE($8, financial_year),
          mou_duration = COALESCE($9, mou_duration),
          execution_status = $10,
          rag_status = $11,
          rag_reason = COALESCE($12, rag_reason),
          renewal_status = COALESCE($13, renewal_status),
          remarks = COALESCE($14, remarks),
          availability_status = $15,
          updated_at = NOW()
         WHERE id = $16`,
        [
          p.district,
          p.state,
          p.beneficiariesCount,
          p.verticalLead,
          p.projectLead,
          p.partnershipManager,
          p.financePoc,
          p.financialYear,
          p.mouDuration,
          p.executionStatus,
          p.ragStatus,
          p.ragReason,
          p.renewalStatus,
          p.remarks,
          availStatus,
          projectId,
        ]
      );
      updatedProjects++;
    } else {
      const code = `${vInfo.code}-IMP-${Date.now().toString().slice(-4)}-${createdProjects + 1}`;
      const ins = await pool.query(
        `INSERT INTO projects (
          project_code, vertical_id, donor_id, availability_status, s_no,
          project_name, location_name, district, state, beneficiaries_count,
          vertical_lead, project_lead, partnership_manager, finance_poc,
          financial_year, mou_duration, project_type, execution_status,
          rag_status, rag_reason, cdo_checked, renewal_status, remarks, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
        RETURNING id`,
        [
          code,
          vInfo.id,
          donorId,
          availStatus,
          p.sNo,
          p.projectName,
          p.locationName,
          p.district,
          p.state,
          p.beneficiariesCount,
          p.verticalLead,
          p.projectLead,
          p.partnershipManager,
          p.financePoc,
          p.financialYear,
          p.mouDuration,
          p.projectType,
          p.executionStatus,
          p.ragStatus,
          p.ragReason,
          p.cdoChecked,
          p.renewalStatus,
          p.remarks,
          `Excel Import (${authRes.user.name})`,
        ]
      );
      projectId = ins.rows[0].id as number;
      createdProjects++;
    }

    if (p.lineItems.length > 0) {
      await pool.query(`DELETE FROM project_line_items WHERE project_id = $1`, [projectId]);
      for (let i = 0; i < p.lineItems.length; i++) {
        const li = p.lineItems[i];
        await pool.query(
          `INSERT INTO project_line_items (
            project_id, sort_order, title, start_date, end_date,
            execution_status, computed_alert, status_notes, milestones, updated_by
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            projectId,
            i + 1,
            li.title,
            li.startDate,
            li.endDate,
            li.executionStatus,
            li.computedAlert,
            li.statusNotes,
            JSON.stringify(li.milestones),
            authRes.user.name,
          ]
        );
        importedLineItems++;
      }
    }
  }

  await pool.query(
    `INSERT INTO attachments (entity_type, entity_id, file_name, content_type, size_bytes, blob_key, blob_url, uploaded_by_name)
     VALUES ('EXCEL_IMPORT', 0, $1, $2, $3, $4, $5, $6)`,
    [
      file.name,
      file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer.length,
      storedBlob.blobKey,
      `/api/blobs/${encodeURIComponent(storedBlob.blobKey)}`,
      authRes.user.name,
    ]
  );

  await pool.query(
    `INSERT INTO activity_logs (entity_type, actor_id, actor_name, actor_role, action, message)
     VALUES ('IMPORT', $1, $2, $3, 'EXCEL_IMPORT_COMMITTED', $4)`,
    [
      authRes.user.id,
      authRes.user.name,
      authRes.user.role,
      `Imported "${file.name}": ${createdProjects} created, ${updatedProjects} updated, ${importedLineItems} line items synced (stored in ${storedBlob.provider}).`,
    ]
  );

  return NextResponse.json({
    imported: true,
    fileName: file.name,
    blobProvider: storedBlob.provider,
    createdProjects,
    updatedProjects,
    importedLineItems,
  });
}
