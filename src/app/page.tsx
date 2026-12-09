"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Handshake,
  Sprout,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatInr } from "@/components/RagBadge";

interface VerticalRow {
  id: number;
  slug: string;
  name: string;
  code: string;
  lead_name: string | null;
  total_projects: number;
  available_projects: number;
  total_beneficiaries: number;
  red_count: number;
  amber_count: number;
  green_count: number;
  completed_count: number;
  approved_budget_inr: number;
  utilized_budget_inr: number;
}

interface DashboardPayload {
  totals: {
    totalProjects: number;
    availableProjects: number;
    totalBeneficiaries: number;
    redCount: number;
    amberCount: number;
    greenCount: number;
    completedCount: number;
    approvedBudgetInr: number;
    utilizedBudgetInr: number;
  };
  verticals: VerticalRow[];
  renewalBreakdown: Array<{ renewal_status: string; count: number }>;
  inquiries: {
    total_inquiries: number;
    awaiting_ops: number;
    quotation_shared: number;
    ready_to_convert: number;
    converted: number;
  };
  ruralStats: {
    projects_count: number;
    available_count: number;
    donor_count: number;
    beneficiaries: number;
    total_line_items: number;
    completed_line_items: number;
    red_line_items: number;
    amber_line_items: number;
  };
  recentActivity: Array<{
    id: number;
    entity_type: string;
    actor_name: string;
    actor_role: string;
    action: string;
    message: string;
    created_at: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d));
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Banner */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Live CSR Portfolio & Rural Development Dashboard
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/projects?vertical=rural-development"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm"
            >
              <Sprout className="w-4 h-4" />
              Open Rural Devt Tracker
            </Link>
            <Link
              href="/import"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4 text-teal-600" />
              Upload Workbook
            </Link>
          </div>
        </div>

        {!data ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Allocated Projects</span>
                  <FolderOpen className="w-4 h-4 text-teal-600" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2">
                  {data.totals.totalProjects}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  + <span className="font-semibold text-teal-700">{data.totals.availableProjects} Available</span> ready-to-pitch projects
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Total Beneficiaries</span>
                  <Users className="w-4 h-4 text-sky-600" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2">
                  {data.totals.totalBeneficiaries.toLocaleString("en-IN")}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Across 7 NGO verticals (FY 2025–26)
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>RAG Health Overview</span>
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                </div>
                <div className="flex items-baseline gap-3 mt-2">
                  <span className="text-xl font-bold text-red-600">{data.totals.redCount} Red</span>
                  <span className="text-xl font-bold text-amber-600">{data.totals.amberCount} Amber</span>
                  <span className="text-xl font-bold text-emerald-600">{data.totals.greenCount} Green</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {data.totals.completedCount} projects marked Completed
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Partnership ↔ Ops Queue</span>
                  <Handshake className="w-4 h-4 text-indigo-600" />
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-2">
                  {data.inquiries.awaiting_ops + data.inquiries.quotation_shared + data.inquiries.ready_to_convert}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {data.inquiries.awaiting_ops} awaiting quote · {data.inquiries.quotation_shared} quoted · {data.inquiries.ready_to_convert} approved
                </p>
              </div>
            </div>

            {/* Rural Development Flagship Card */}
            <div className="bg-gradient-to-r from-teal-900 to-emerald-800 rounded-2xl p-6 text-white shadow-md">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 text-teal-100">
                    Primary Reference Vertical · Rural Devt - Dashboard & Detailed Projects
                  </span>
                  <h2 className="text-xl font-bold mt-2">
                    Rural Development — Village Adoption Program (VAP)
                  </h2>
                  <p className="text-sm text-teal-100 mt-1">
                    Tracks village-level MoU line items, monthly Gantt milestones (Apr 2025 – Mar 2026), automated start/end alerts, and 2026–27 renewals.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                  <div className="bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-teal-100">Active Villages</p>
                    <p className="text-2xl font-bold">{data.ruralStats.projects_count}</p>
                    <p className="text-[11px] text-teal-200">{data.ruralStats.available_count} available</p>
                  </div>
                  <div className="bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-teal-100">Beneficiaries</p>
                    <p className="text-2xl font-bold">{data.ruralStats.beneficiaries.toLocaleString("en-IN")}</p>
                    <p className="text-[11px] text-teal-200">{data.ruralStats.donor_count} single donors</p>
                  </div>
                  <div className="bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-teal-100">MoU Line Items</p>
                    <p className="text-2xl font-bold">{data.ruralStats.total_line_items}</p>
                    <p className="text-[11px] text-teal-200">{data.ruralStats.completed_line_items} completed</p>
                  </div>
                  <div className="bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-teal-100">Overdue Alerts</p>
                    <p className="text-2xl font-bold text-amber-300">
                      {data.ruralStats.red_line_items + data.ruralStats.amber_line_items}
                    </p>
                    <p className="text-[11px] text-teal-200">{data.ruralStats.red_line_items} Red · {data.ruralStats.amber_line_items} Amber</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Master Dashboard Matrix (All 7 Verticals) */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Master Tracker Across All 7 Verticals
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live database aggregation matching Nirmaan&apos;s Master Dashboard sheet
                  </p>
                </div>
                <Link
                  href="/projects"
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1"
                >
                  View all projects <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Vertical</th>
                      <th className="px-4 py-3">Lead</th>
                      <th className="px-4 py-3 text-right">Allocated</th>
                      <th className="px-4 py-3 text-right">Available</th>
                      <th className="px-4 py-3 text-right">Beneficiaries</th>
                      <th className="px-4 py-3 text-center">Red</th>
                      <th className="px-4 py-3 text-center">Amber</th>
                      <th className="px-4 py-3 text-center">Green</th>
                      <th className="px-4 py-3 text-center">Completed</th>
                      <th className="px-4 py-3 text-right">Approved Budget</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.verticals.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          <Link
                            href={`/projects?vertical=${v.slug}`}
                            className="hover:text-teal-700 flex items-center gap-2"
                          >
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-600">
                              {v.code}
                            </span>
                            {v.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-slate-600 text-xs">{v.lead_name || "—"}</td>
                        <td className="px-4 py-3 text-right font-semibold">{v.total_projects}</td>
                        <td className="px-4 py-3 text-right">
                          {v.available_projects > 0 ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700">
                              {v.available_projects}
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs">
                          {v.total_beneficiaries.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block min-w-7 px-2 py-0.5 rounded text-xs font-semibold bg-red-50 text-red-700">
                            {v.red_count}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block min-w-7 px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-700">
                            {v.amber_count}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block min-w-7 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700">
                            {v.green_count}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block min-w-7 px-2 py-0.5 rounded text-xs font-semibold bg-sky-50 text-sky-700">
                            {v.completed_count}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                          {formatInr(v.approved_budget_inr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Grid: Renewal Pipeline & Activity Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-600" />
                    Project Renewal Status (2026–27)
                  </h2>
                  <Link href="/reports" className="text-xs font-semibold text-teal-700">
                    Donor Report →
                  </Link>
                </div>
                <div className="space-y-3">
                  {data.renewalBreakdown.map((item) => {
                    const pct = Math.max(
                      4,
                      Math.round((item.count / Math.max(1, data.totals.totalProjects)) * 100)
                    );
                    return (
                      <div key={item.renewal_status}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">
                            {item.renewal_status}
                          </span>
                          <span className="font-semibold text-slate-900">{item.count}</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-teal-600" />
                    Unified Partnership ↔ Ops Feed
                  </h2>
                  <Link href="/collaboration" className="text-xs font-semibold text-teal-700">
                    Open Hub →
                  </Link>
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {data.recentActivity.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-slate-800">
                          {log.actor_name}{" "}
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 ml-1">
                            {log.actor_role}
                          </span>
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-600">{log.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
