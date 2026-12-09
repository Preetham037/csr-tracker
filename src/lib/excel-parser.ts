import * as XLSX from "xlsx";
import {
  computeLineItemAlert,
  normalizeExecutionStatus,
  normalizeRagStatus,
} from "./rag-engine";

export interface ParsedLineItem {
  title: string;
  startDate: string | null;
  endDate: string | null;
  executionStatus: "Not Started" | "In Progress" | "Completed";
  computedAlert: string;
  statusNotes: string | null;
  milestones: Record<string, string>;
}

export interface ParsedProject {
  verticalSlug: string;
  verticalName: string;
  sNo: number;
  donor: string;
  projectName: string;
  locationName: string;
  district: string | null;
  state: string | null;
  beneficiariesCount: number;
  verticalLead: string | null;
  projectLead: string | null;
  partnershipManager: string | null;
  financePoc: string | null;
  financialYear: string;
  mouDuration: string | null;
  projectType: string;
  executionStatus: string;
  ragStatus: "Red" | "Amber" | "Green" | "Completed";
  ragReason: string | null;
  cdoChecked: string | null;
  renewalStatus: string;
  remarks: string | null;
  lineItems: ParsedLineItem[];
}

export interface WorkbookParseResult {
  detectedSheets: string[];
  verticalsMatched: string[];
  projects: ParsedProject[];
  totalLineItems: number;
  totalMilestones: number;
  warnings: string[];
}

const SHEET_TO_VERTICAL: Array<{ match: RegExp; slug: string; name: string }> = [
  { match: /rural/i, slug: "rural-development", name: "Rural Development" },
  { match: /edu/i, slug: "holistic-education", name: "Holistic Education" },
  { match: /skill/i, slug: "skills-empowerment", name: "Skills & Economic Empowerment" },
  { match: /health/i, slug: "health-wellbeing", name: "Health & Wellbeing" },
  { match: /env/i, slug: "environment-sustainability", name: "Environment & Sustainability" },
  { match: /(^dr\b|disaster)/i, slug: "disaster-relief", name: "Disaster Relief & Rehabilitation" },
  { match: /deihic|community/i, slug: "community-development", name: "Community Development (DEIHIC)" },
];

function detectVertical(sheetName: string): { slug: string; name: string } {
  for (const rule of SHEET_TO_VERTICAL) {
    if (rule.match.test(sheetName)) return { slug: rule.slug, name: rule.name };
  }
  return { slug: "rural-development", name: "Rural Development" };
}

function cleanStr(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function parseExcelDate(val: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "number" && val > 20000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return `${String(parsed.y).padStart(4, "0")}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  const s = String(val).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

function normalizeMonthHeader(val: unknown, idxInMonths: number): string | null {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    let y = val.getUTCFullYear();
    const m = val.getUTCMonth() + 1;
    if (y === 2025 && (m === 1 || m === 2 || m === 3) && idxInMonths >= 9) {
      y = 2026;
    }
    return `${y}-${String(m).padStart(2, "0")}`;
  }
  if (typeof val === "number" && val > 20000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      let y = parsed.y;
      const m = parsed.m;
      if (y === 2025 && (m === 1 || m === 2 || m === 3) && idxInMonths >= 9) {
        y = 2026;
      }
      return `${y}-${String(m).padStart(2, "0")}`;
    }
  }
  const s = cleanStr(val);
  if (!s) return null;
  return s.slice(0, 16);
}

function findCol(headers: string[], candidates: RegExp[]): number {
  for (const rx of candidates) {
    const idx = headers.findIndex((h) => rx.test(h));
    if (idx !== -1) return idx;
  }
  return -1;
}

export function parseNirmaanWorkbook(
  buffer: Buffer,
  defaultVerticalSlug = "rural-development"
): WorkbookParseResult {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const warnings: string[] = [];
  const projects: ParsedProject[] = [];
  const verticalsSet = new Set<string>();

  const sheetNames = wb.SheetNames;
  const dashboardSheets = sheetNames.filter((n) => /dashboard/i.test(n) && !/master/i.test(n));
  const detailedSheets = sheetNames.filter((n) => /detailed/i.test(n));

  // Map vertical -> dashboard projects
  const projByVerticalAndKey = new Map<string, ParsedProject>();
  const projByVerticalAndSno = new Map<string, ParsedProject>();

  for (const dashName of dashboardSheets) {
    const vertical = detectVertical(dashName);
    verticalsSet.add(vertical.name);
    const ws = wb.Sheets[dashName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: null });
    if (rows.length < 2) continue;

    const headers = (rows[0] || []).map((h) => String(h || "").replace(/\s+/g, " ").trim());
    const idxSno = findCol(headers, [/^s\.?\s*no/i, /^sl\.?\s*no/i, /^#$/]);
    const idxDonor = findCol(headers, [/donor/i]);
    const idxProject = findCol(headers, [/project\s*name/i, /^program$/i]);
    const idxLoc = findCol(headers, [/location/i, /village/i, /school/i, /hospital/i]);
    const idxDist = findCol(headers, [/district/i]);
    const idxState = findCol(headers, [/state/i]);
    const idxBen = findCol(headers, [/ben[ie]ficiar/i, /students/i]);
    const idxVLead = findCol(headers, [/vertical\s*lead/i]);
    const idxPLead = findCol(headers, [/project\s*lead/i, /center\s*manager/i]);
    const idxPM = findCol(headers, [/partnership/i]);
    const idxFin = findCol(headers, [/finance/i]);
    const idxFY = findCol(headers, [/financial\s*year/i]);
    const idxMou = findCol(headers, [/mou\s*duration/i]);
    const idxType = findCol(headers, [/^type/i]);
    const idxStatus = findCol(headers, [/^status$/i]);
    const idxCdo = findCol(headers, [/cdo/i]);
    const idxRenewal = findCol(headers, [/renewal/i]);
    const idxRemarks = findCol(headers, [/remark/i]);

    let seq = 1;
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || !row.some((c) => c !== null && c !== "")) continue;
      const donor = idxDonor >= 0 ? cleanStr(row[idxDonor]) : null;
      const pName = idxProject >= 0 ? cleanStr(row[idxProject]) : null;
      if (!donor || /^(total|grand total)/i.test(donor)) continue;

      if (donor.includes("/") || donor.includes("&")) {
        warnings.push(
          `Sheet "${dashName}" row ${r + 1}: Donor "${donor}" contains separator — verify single-donor allocation rule.`
        );
      }

      const loc = (idxLoc >= 0 ? cleanStr(row[idxLoc]) : null) || "Multi-location";
      const status = (idxStatus >= 0 ? cleanStr(row[idxStatus]) : null) || "In-Progress";
      const sNoVal = idxSno >= 0 && typeof row[idxSno] === "number" ? Math.round(row[idxSno] as number) : seq;
      seq++;

      const p: ParsedProject = {
        verticalSlug: vertical.slug,
        verticalName: vertical.name,
        sNo: sNoVal,
        donor,
        projectName: pName || "CSR Project",
        locationName: loc,
        district: idxDist >= 0 ? cleanStr(row[idxDist]) : null,
        state: idxState >= 0 ? cleanStr(row[idxState]) : null,
        beneficiariesCount:
          idxBen >= 0 && typeof row[idxBen] === "number" ? Math.round(row[idxBen] as number) : 0,
        verticalLead: idxVLead >= 0 ? cleanStr(row[idxVLead]) : null,
        projectLead: idxPLead >= 0 ? cleanStr(row[idxPLead]) : null,
        partnershipManager: idxPM >= 0 ? cleanStr(row[idxPM]) : null,
        financePoc: idxFin >= 0 ? cleanStr(row[idxFin]) : null,
        financialYear: (idxFY >= 0 ? cleanStr(row[idxFY]) : null) || "2025-26",
        mouDuration: idxMou >= 0 ? cleanStr(row[idxMou]) : null,
        projectType: (idxType >= 0 ? cleanStr(row[idxType]) : null) || "New",
        executionStatus: status,
        ragStatus: /complet/i.test(status) ? "Completed" : "Green",
        ragReason: null,
        cdoChecked: idxCdo >= 0 ? cleanStr(row[idxCdo]) : null,
        renewalStatus: (idxRenewal >= 0 ? cleanStr(row[idxRenewal]) : null) || "Yet to update the status",
        remarks: idxRemarks >= 0 ? cleanStr(row[idxRemarks]) : null,
        lineItems: [],
      };

      const key = `${vertical.slug}::${donor.toLowerCase()}::${loc.toLowerCase()}`;
      projByVerticalAndKey.set(key, p);
      projByVerticalAndSno.set(`${vertical.slug}::${donor.toLowerCase()}::${sNoVal}`, p);
      projects.push(p);
    }
  }

  // Parse Detailed Projects sheets (grouped blocks)
  for (const detName of detailedSheets) {
    if (/skills/i.test(detName)) continue; // Skills detailed uses monthly Target/Achieved columns
    const vertical = detectVertical(detName);
    verticalsSet.add(vertical.name);
    const ws = wb.Sheets[detName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: null });
    if (rows.length < 2) continue;

    const rawHeaders = rows[0] || [];
    const headers = rawHeaders.map((h) => String(h || "").replace(/\s+/g, " ").trim());

    const idxSno = findCol(headers, [/^s\.?\s*no/i, /^sl\.?\s*no/i, /^#$/, /^f$/i]);
    const idxDonor = findCol(headers, [/donor/i]);
    const idxProject = findCol(headers, [/project\s*name/i]);
    const idxLoc = findCol(headers, [/village/i, /school/i, /hospital/i, /location/i]);
    const idxDist = findCol(headers, [/district/i]);
    const idxState = findCol(headers, [/state/i]);
    const idxPLead = findCol(headers, [/project\s*lead/i]);
    const idxRag = findCol(headers, [/^rag\s*status/i]);
    const idxReason = findCol(headers, [/reason/i]);
    const idxItem = findCol(headers, [/line\s*item/i]);
    const idxStart = findCol(headers, [/start\s*date/i]);
    const idxEnd = findCol(headers, [/end\s*date/i]);
    // Second "Status" column (execution status: Completed / In Progress / Not Started)
    const statusIndices = headers
      .map((h, i) => (/^status$/i.test(h) ? i : -1))
      .filter((i) => i !== -1);
    const idxExecStatus = statusIndices.length > 1 ? statusIndices[statusIndices.length - 1] : statusIndices[0] ?? -1;
    const idxNotes = findCol(headers, [/status\s*as\s*on\s*today/i]);

    // Identify monthly columns after idxNotes or idxExecStatus
    const monthStartCol = Math.max(idxNotes, idxExecStatus, idxEnd) + 1;
    const monthCols: Array<{ idx: number; label: string }> = [];
    for (let c = monthStartCol; c < Math.min(rawHeaders.length, monthStartCol + 12); c++) {
      const lbl = normalizeMonthHeader(rawHeaders[c], c - monthStartCol);
      if (lbl) monthCols.push({ idx: c, label: lbl });
    }

    let currentProject: ParsedProject | null = null;
    let blockSeq = 1;

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || !row.some((c) => c !== null && c !== "")) continue;

      const rowSno = idxSno >= 0 ? row[idxSno] : null;
      const rowDonor = idxDonor >= 0 ? cleanStr(row[idxDonor]) : null;
      const isNewBlock = rowSno !== null || rowDonor !== null;

      if (isNewBlock && rowDonor) {
        const loc = (idxLoc >= 0 ? cleanStr(row[idxLoc]) : null) || "Multi-location";
        const key = `${vertical.slug}::${rowDonor.toLowerCase()}::${loc.toLowerCase()}`;
        const parsedSno = typeof rowSno === "number" ? Math.round(rowSno) : null;
        let target = projByVerticalAndKey.get(key);
        if (!target && parsedSno !== null) {
          target = projByVerticalAndSno.get(`${vertical.slug}::${rowDonor.toLowerCase()}::${parsedSno}`);
        }

        if (!target) {
          // Create project if uploaded without a Dashboard sheet (e.g., standalone Detailed sheet)
          target = {
            verticalSlug: vertical.slug || defaultVerticalSlug,
            verticalName: vertical.name,
            sNo: typeof rowSno === "number" ? Math.round(rowSno) : blockSeq++,
            donor: rowDonor,
            projectName: (idxProject >= 0 ? cleanStr(row[idxProject]) : null) || "Village Adoption Program",
            locationName: loc,
            district: idxDist >= 0 ? cleanStr(row[idxDist]) : null,
            state: idxState >= 0 ? cleanStr(row[idxState]) : null,
            beneficiariesCount: 0,
            verticalLead: null,
            projectLead: idxPLead >= 0 ? cleanStr(row[idxPLead]) : null,
            partnershipManager: null,
            financePoc: null,
            financialYear: "2025-26",
            mouDuration: null,
            projectType: "New",
            executionStatus: "In-Progress",
            ragStatus: idxRag >= 0 ? normalizeRagStatus(cleanStr(row[idxRag])) : "Green",
            ragReason: idxReason >= 0 ? cleanStr(row[idxReason]) : null,
            cdoChecked: null,
            renewalStatus: "Yet to update the status",
            remarks: null,
            lineItems: [],
          };
          projByVerticalAndKey.set(key, target);
          projects.push(target);
        } else {
          if (idxRag >= 0 && cleanStr(row[idxRag])) {
            target.ragStatus = normalizeRagStatus(cleanStr(row[idxRag]));
          }
          if (idxReason >= 0 && cleanStr(row[idxReason])) {
            target.ragReason = cleanStr(row[idxReason]);
          }
        }
        currentProject = target;
      }

      if (currentProject && idxItem >= 0 && cleanStr(row[idxItem])) {
        const title = cleanStr(row[idxItem])!;
        const startDate = idxStart >= 0 ? parseExcelDate(row[idxStart]) : null;
        const endDate = idxEnd >= 0 ? parseExcelDate(row[idxEnd]) : null;
        const execStatus = normalizeExecutionStatus(
          idxExecStatus >= 0 ? cleanStr(row[idxExecStatus]) : "Not Started"
        );
        const statusNotes = idxNotes >= 0 ? cleanStr(row[idxNotes]) : null;

        const milestones: Record<string, string> = {};
        for (const mc of monthCols) {
          const val = mc.idx < row.length ? cleanStr(row[mc.idx]) : null;
          if (val) milestones[mc.label] = val;
        }

        const alert = computeLineItemAlert(execStatus, startDate, endDate);
        currentProject.lineItems.push({
          title,
          startDate,
          endDate,
          executionStatus: execStatus,
          computedAlert: alert.alertText,
          statusNotes,
          milestones,
        });
      }
    }
  }

  const totalLineItems = projects.reduce((s, p) => s + p.lineItems.length, 0);
  const totalMilestones = projects.reduce(
    (s, p) => s + p.lineItems.reduce((ms, li) => ms + Object.keys(li.milestones).length, 0),
    0
  );

  return {
    detectedSheets: sheetNames,
    verticalsMatched: Array.from(verticalsSet),
    projects,
    totalLineItems,
    totalMilestones,
    warnings,
  };
}
