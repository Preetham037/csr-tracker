export type ExecutionStatus = "Not Started" | "In Progress" | "Completed";
export type RagStatus = "Red" | "Amber" | "Green" | "Completed";

export interface LineItemAlertResult {
  alertText: string;
  severity: "red" | "amber" | "green" | "completed" | "info";
}

/**
 * Replicates Nirmaan's exact Excel formula from "Rural Devt - Detailed Projects" (Column J):
 * =IF(M2="Not Started",
 *   IF(DAYS(K2,TODAY())=-1,"AMBER - Line Item Didn't Start On Time",
 *   IF(DAYS(K2,TODAY())<-1,"RED - Alert - Line Item Didn't Start On Time",
 *   IF(DAYS(K2,TODAY())<=7,"Alert - Line Item About to Start","Line Item on Track"))),
 * IF(M2="In Progress",
 *   IF(DAYS(L2,TODAY())=0,"AMBER - Line Item Ending Today",
 *   IF(DAYS(L2,TODAY())<0,"RED - Line Item Didn't End On Time",
 *   IF(DAYS(L2,TODAY())<=7,"Alert - Line Item About to Close","Line Item On Track"))),
 * IF(M2="Completed","Line Item Completed")))
 */
export function computeLineItemAlert(
  executionStatus: string | null | undefined,
  startDate: string | Date | null | undefined,
  endDate: string | Date | null | undefined,
  referenceDate: Date = new Date()
): LineItemAlertResult {
  const status = normalizeExecutionStatus(executionStatus);

  if (status === "Completed") {
    return { alertText: "Line Item Completed", severity: "completed" };
  }

  const todayUTC = toUtcDay(referenceDate);

  if (status === "Not Started") {
    const start = parseDateOnly(startDate);
    if (!start) {
      return { alertText: "Line Item on Track", severity: "green" };
    }
    const daysToStart = diffDays(start, todayUTC);
    if (daysToStart === -1) {
      return {
        alertText: "AMBER - Line Item Didn't Start On Time",
        severity: "amber",
      };
    }
    if (daysToStart < -1) {
      return {
        alertText: "RED - Alert - Line Item Didn't Start On Time",
        severity: "red",
      };
    }
    if (daysToStart <= 7) {
      return {
        alertText: "Alert - Line Item About to Start",
        severity: "info",
      };
    }
    return { alertText: "Line Item on Track", severity: "green" };
  }

  // In Progress
  const end = parseDateOnly(endDate);
  if (!end) {
    return { alertText: "Line Item On Track", severity: "green" };
  }
  const daysToEnd = diffDays(end, todayUTC);
  if (daysToEnd === 0) {
    return {
      alertText: "AMBER - Line Item Ending Today",
      severity: "amber",
    };
  }
  if (daysToEnd < 0) {
    return {
      alertText: "RED - Line Item Didn't End On Time",
      severity: "red",
    };
  }
  if (daysToEnd <= 7) {
    return {
      alertText: "Alert - Line Item About to Close",
      severity: "info",
    };
  }
  return { alertText: "Line Item On Track", severity: "green" };
}

export function normalizeExecutionStatus(val: string | null | undefined): ExecutionStatus {
  const s = (val || "").trim().toLowerCase();
  if (s.includes("complet")) return "Completed";
  if (s.includes("progress") || s.includes("ongoing")) return "In Progress";
  return "Not Started";
}

export function normalizeRagStatus(val: string | null | undefined): RagStatus {
  const s = (val || "").trim().toLowerCase();
  if (s.includes("red")) return "Red";
  if (s.includes("amber") || s.includes("yellow")) return "Amber";
  if (s.includes("complet")) return "Completed";
  return "Green";
}

export function rollupProjectRag(
  lineItems: Array<{ executionStatus?: string | null; startDate?: string | Date | null; endDate?: string | Date | null }>,
  referenceDate: Date = new Date()
): RagStatus {
  if (!lineItems.length) return "Green";
  let allCompleted = true;
  let hasRed = false;
  let hasAmber = false;

  for (const li of lineItems) {
    const res = computeLineItemAlert(li.executionStatus, li.startDate, li.endDate, referenceDate);
    if (res.severity !== "completed") allCompleted = false;
    if (res.severity === "red") hasRed = true;
    if (res.severity === "amber" || res.severity === "info") hasAmber = true;
  }

  if (allCompleted) return "Completed";
  if (hasRed) return "Red";
  if (hasAmber) return "Amber";
  return "Green";
}

function parseDateOnly(d: string | Date | null | undefined): number | null {
  if (!d) return null;
  if (d instanceof Date) {
    if (Number.isNaN(d.getTime())) return null;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  const str = String(d).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (m) {
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

function toUtcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function diffDays(targetUtcMs: number, baseUtcMs: number): number {
  return Math.round((targetUtcMs - baseUtcMs) / 86_400_000);
}
