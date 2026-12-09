"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, FileText, Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBadge, formatInr, RagBadge } from "@/components/RagBadge";

interface ReportPayload {
  generatedAt: string;
  generatedBy: string;
  summary: {
    projectCount: number;
    totalBeneficiaries: number;
    totalApprovedBudgetInr: number;
    totalUtilizedBudgetInr: number;
    ragCounts: { Red: number; Amber: number; Green: number; Completed: number };
  };
  projects: Array<{
    id: number;
    project_code: string;
    vertical_name: string;
    donor_name: string;
    project_name: string;
    location_name: string;
    district: string | null;
    state: string | null;
    beneficiaries_count: number;
    project_lead: string | null;
    partnership_manager: string | null;
    mou_duration: string | null;
    rag_status: string;
    renewal_status: string;
    approved_budget_inr: number;
    utilized_budget_inr: number;
    lineItems: Array<{
      id: number;
      title: string;
      execution_status: string;
      computed_alert: string;
      status_notes: string | null;
    }>;
  }>;
}

function ReportsContent() {
  const searchParams = useSearchParams();
  const initialDonor = searchParams.get("donorId") || "all";
  const initialProject = searchParams.get("projectId") || "";

  const [donors, setDonors] = useState<Array<{ id: number; name: string }>>([]);
  const [verticals, setVerticals] = useState<Array<{ slug: string; name: string }>>([]);
  const [donorId, setDonorId] = useState(initialDonor);
  const [verticalSlug, setVerticalSlug] = useState(
    initialDonor === "all" && !initialProject ? "rural-development" : "all"
  );
  const [report, setReport] = useState<ReportPayload | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/donors").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/verticals").then((r) => (r.ok ? r.json() : null)),
    ]).then(([d, v]) => {
      if (d?.donors) setDonors(d.donors);
      if (v?.verticals) setVerticals(v.verticals);
    });
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (initialProject) qs.set("projectId", initialProject);
    else {
      qs.set("donorId", donorId);
      qs.set("verticalSlug", verticalSlug);
    }
    fetch(`/api/reports?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setReport(d));
  }, [donorId, verticalSlug, initialProject]);

  const selectedDonorName =
    donors.find((d) => String(d.id) === donorId)?.name || "All Donors";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Controls (hidden when printing PDF) */}
        <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mr-2">
              <FileText className="w-4 h-4 text-teal-600" />
              Donor-Ready Report Builder
            </div>
            <select
              value={donorId}
              onChange={(e) => setDonorId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white font-medium"
            >
              <option value="all">All Corporate Donors</option>
              {donors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={verticalSlug}
              onChange={(e) => setVerticalSlug(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white font-medium"
            >
              <option value="all">All 7 Verticals</option>
              {verticals.map((v) => (
                <option key={v.slug} value={v.slug}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <a
              href={`/api/export/excel?verticalSlug=${verticalSlug}&donorId=${donorId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Download className="w-4 h-4 text-teal-600" />
              Download Excel (.xlsx)
            </a>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print / Export PDF
            </button>
          </div>
        </div>

        {/* Printable Donor-Ready Report */}
        {report && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Nirmaan Organization · CSR Impact & Milestone Update
                </p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">
                  {initialProject && report.projects[0]
                    ? `${report.projects[0].donor_name} — ${report.projects[0].location_name}`
                    : `${selectedDonorName} Portfolio Progress Report`}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Generated by {report.generatedBy} on{" "}
                  {new Date(report.generatedAt).toLocaleString()}
                </p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <p className="font-bold text-slate-800">Single-Donor Verified</p>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Projects Covered</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {report.summary.projectCount}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Lives Impacted</p>
                <p className="text-2xl font-bold text-teal-700 mt-1">
                  {report.summary.totalBeneficiaries.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Approved / Utilized</p>
                <p className="text-lg font-bold text-slate-900 mt-1">
                  {formatInr(report.summary.totalApprovedBudgetInr)} /{" "}
                  <span className="text-teal-700">
                    {formatInr(report.summary.totalUtilizedBudgetInr)}
                  </span>
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Portfolio RAG</p>
                <p className="text-xs font-semibold text-slate-800 mt-2">
                  <span className="text-emerald-700">{report.summary.ragCounts.Green} Green</span> ·{" "}
                  <span className="text-sky-700">{report.summary.ragCounts.Completed} Done</span> ·{" "}
                  <span className="text-amber-700">{report.summary.ragCounts.Amber} Amber</span> ·{" "}
                  <span className="text-red-700">{report.summary.ragCounts.Red} Red</span>
                </p>
              </div>
            </div>

            {/* Project Breakdown */}
            <div className="space-y-4">
              {report.projects.slice(0, 40).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 p-4 space-y-3 break-inside-avoid"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-slate-500 mr-2">
                        {p.project_code}
                      </span>
                      <span className="font-bold text-slate-900 text-sm">
                        {p.donor_name} · {p.location_name} ({p.project_name})
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {p.vertical_name} · {p.district}, {p.state} ·{" "}
                        {p.beneficiaries_count.toLocaleString("en-IN")} beneficiaries · Ops Lead:{" "}
                        {p.project_lead || "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">{p.renewal_status}</span>
                      <RagBadge status={p.rag_status} />
                    </div>
                  </div>

                  {p.lineItems.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-t border-slate-100">
                        <thead>
                          <tr className="text-slate-500">
                            <th className="py-1.5 pr-3">MoU Line Item</th>
                            <th className="py-1.5 pr-3">Status</th>
                            <th className="py-1.5 pr-3">Automated Alert</th>
                            <th className="py-1.5">Field Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {p.lineItems.map((li) => (
                            <tr key={li.id}>
                              <td className="py-1.5 pr-3 font-medium text-slate-800">{li.title}</td>
                              <td className="py-1.5 pr-3">{li.execution_status}</td>
                              <td className="py-1.5 pr-3">
                                <AlertBadge alertText={li.computed_alert} />
                              </td>
                              <td className="py-1.5 text-slate-500">{li.status_notes || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading reports...</div>}>
      <ReportsContent />
    </Suspense>
  );
}
