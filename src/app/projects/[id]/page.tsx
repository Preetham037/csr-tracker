"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  FileText,
  Paperclip,
  Plus,
  Save,
  Trash2,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";
import { AlertBadge, formatInr, RagBadge } from "@/components/RagBadge";

const MONTHS = [
  { key: "2025-04", label: "Apr 25" },
  { key: "2025-05", label: "May 25" },
  { key: "2025-06", label: "Jun 25" },
  { key: "2025-07", label: "Jul 25" },
  { key: "2025-08", label: "Aug 25" },
  { key: "2025-09", label: "Sep 25" },
  { key: "2025-10", label: "Oct 25" },
  { key: "2025-11", label: "Nov 25" },
  { key: "2025-12", label: "Dec 25" },
  { key: "2026-01", label: "Jan 26" },
  { key: "2026-02", label: "Feb 26" },
  { key: "2026-03", label: "Mar 26" },
];

interface LineItem {
  id: number;
  title: string;
  start_date: string | null;
  end_date: string | null;
  execution_status: "Not Started" | "In Progress" | "Completed";
  computed_alert: string;
  status_notes: string | null;
  budget_inr: number;
  milestones: Record<string, string>;
}

interface Attachment {
  id: number;
  file_name: string;
  size_bytes: number;
  blob_url: string;
  uploaded_by_name: string;
  created_at: string;
}

interface ActivityLog {
  id: number;
  actor_name: string;
  actor_role: string;
  message: string;
  created_at: string;
}

interface ProjectDetail {
  id: number;
  project_code: string;
  vertical_name: string;
  vertical_slug: string;
  donor_id: number | null;
  donor_name: string | null;
  availability_status: string;
  project_name: string;
  location_name: string;
  district: string | null;
  state: string | null;
  beneficiaries_count: number;
  vertical_lead: string | null;
  project_lead: string | null;
  partnership_manager: string | null;
  finance_poc: string | null;
  financial_year: string;
  mou_duration: string | null;
  execution_status: string;
  rag_status: string;
  rag_reason: string | null;
  renewal_status: string;
  estimated_budget_inr: number;
  approved_budget_inr: number;
  utilized_budget_inr: number;
  remarks: string | null;
}

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = String(params.id);

  const [user, setUser] = useState<CurrentUser | null>(null);
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Add line item state
  const [newTitle, setNewTitle] = useState("");
  const [newStart, setNewStart] = useState("2026-04-01");
  const [newEnd, setNewEnd] = useState("2026-09-30");
  const [newBudget, setNewBudget] = useState("200000");

  // Single donor allocation state (when AVAILABLE)
  const [allocateDonor, setAllocateDonor] = useState("");

  // Project metadata edit state
  const [ragStatus, setRagStatus] = useState("Green");
  const [renewalStatus, setRenewalStatus] = useState("");
  const [ragReason, setRagReason] = useState("");
  const [utilizedBudget, setUtilizedBudget] = useState("0");

  // Milestone cell editing modal
  const [editingCell, setEditingCell] = useState<{
    itemId: number;
    itemTitle: string;
    monthKey: string;
    monthLabel: string;
    value: string;
  } | null>(null);

  async function loadDetail() {
    setLoading(true);
    const res = await fetch(`/api/projects/${projectId}`);
    if (res.ok) {
      const data = await res.json();
      setProject(data.project);
      setLineItems(data.lineItems || []);
      setAttachments(data.attachments || []);
      setLogs(data.activityLogs || []);
      setRagStatus(data.project.rag_status || "Green");
      setRenewalStatus(data.project.renewal_status || "Yet to update the status");
      setRagReason(data.project.rag_reason || "");
      setUtilizedBudget(String(data.project.utilized_budget_inr || 0));
    }
    setLoading(false);
  }

  useEffect(() => {
    loadDetail();
  }, [projectId]);

  async function handleProjectMetaSave() {
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ragStatus,
        renewalStatus,
        ragReason,
        utilizedBudgetInr: Number(utilizedBudget || 0),
      }),
    });
    if (res.ok) {
      setMsg("Project metadata updated & logged.");
      loadDetail();
    }
  }

  async function handleAllocateDonor(e: React.FormEvent) {
    e.preventDefault();
    if (!allocateDonor.trim()) return;
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        donorName: allocateDonor.trim(),
        availabilityStatus: "ONGOING",
        partnershipManager: user?.name,
        auditNote: `Allocated Available project to single donor "${allocateDonor.trim()}".`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to allocate donor.");
      return;
    }
    setMsg(`Allocated strictly to single donor: ${allocateDonor.trim()}`);
    setAllocateDonor("");
    loadDetail();
  }

  async function handleLineItemUpdate(
    lineItemId: number,
    patch: Record<string, unknown>
  ) {
    const res = await fetch(`/api/projects/${projectId}/line-items`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineItemId, ...patch }),
    });
    if (res.ok) {
      setMsg("Line item & automated RAG alert recalculated.");
      loadDetail();
    }
  }

  async function handleAddLineItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch(`/api/projects/${projectId}/line-items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        startDate: newStart || null,
        endDate: newEnd || null,
        budgetInr: Number(newBudget || 0),
        executionStatus: "Not Started",
      }),
    });
    if (res.ok) {
      setNewTitle("");
      setMsg("MoU line item added.");
      loadDetail();
    }
  }

  async function handleDeleteLineItem(lineItemId: number) {
    const res = await fetch(
      `/api/projects/${projectId}/line-items?lineItemId=${lineItemId}`,
      { method: "DELETE" }
    );
    if (res.ok) loadDetail();
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("entityType", "PROJECT");
    fd.append("entityId", projectId);
    const res = await fetch("/api/attachments", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Uploaded "${file.name}" to ${data.provider}.`);
      loadDetail();
    }
  }

  return (
    <AppShell onUserLoaded={setUser}>
      {loading || !project ? (
        <div className="p-8 text-sm text-slate-500">Loading project workspace...</div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href={`/projects?vertical=${project.vertical_slug}`}
                className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                    {project.project_code}
                  </span>
                  <span className="text-xs font-semibold text-teal-700">
                    {project.vertical_name}
                  </span>
                  <RagBadge status={project.rag_status} />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">
                  {project.location_name} — {project.project_name}
                </h1>
                <p className="text-xs text-slate-500">
                  {project.district || "—"}, {project.state || "—"} · MoU: {project.mou_duration || "FY 2025-26"} ·{" "}
                  <span className="font-semibold text-slate-700">
                    {project.beneficiaries_count.toLocaleString("en-IN")} beneficiaries
                  </span>
                </p>
              </div>
            </div>

            <Link
              href={`/reports?projectId=${project.id}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <FileText className="w-4 h-4" />
              Donor-Ready Progress Report
            </Link>
          </div>

          {msg && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium flex items-center justify-between">
              <span>{msg}</span>
              <button onClick={() => setMsg(null)} className="underline cursor-pointer">
                Dismiss
              </button>
            </div>
          )}

          {/* Top Summary & Single-Donor Allocation Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Single-Donor Allocation & Leads
              </h2>
              {project.availability_status === "AVAILABLE" ? (
                <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 space-y-2">
                  <p className="text-xs font-semibold text-teal-900">
                    Available Project (Operations Pool)
                  </p>
                  <p className="text-[11px] text-teal-700">
                    Not yet allocated. Partnerships or Admin can allocate this project to a single corporate donor.
                  </p>
                  {(user?.role === "PARTNERSHIP" || user?.role === "ADMIN") && (
                    <form onSubmit={handleAllocateDonor} className="flex gap-2 pt-1">
                      <input
                        type="text"
                        required
                        placeholder="Single Donor Name..."
                        value={allocateDonor}
                        onChange={(e) => setAllocateDonor(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded border border-teal-300 bg-white text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded bg-teal-600 text-white text-xs font-semibold cursor-pointer flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> Allocate
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500 uppercase font-semibold">
                    Allocated Single Donor
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {project.donor_name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    1 Donor → Many Projects · 1 Project → 1 Donor Enforced
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div className="p-2.5 rounded bg-slate-50">
                  <p className="text-[10px] text-slate-400">Operations Lead</p>
                  <p className="font-semibold text-slate-800">{project.project_lead || "—"}</p>
                </div>
                <div className="p-2.5 rounded bg-slate-50">
                  <p className="text-[10px] text-slate-400">Partnership Mgr</p>
                  <p className="font-semibold text-slate-800">
                    {project.partnership_manager || "—"}
                  </p>
                </div>
                <div className="p-2.5 rounded bg-slate-50">
                  <p className="text-[10px] text-slate-400">Approved Budget</p>
                  <p className="font-semibold text-slate-800">
                    {formatInr(project.approved_budget_inr || project.estimated_budget_inr)}
                  </p>
                </div>
                <div className="p-2.5 rounded bg-slate-50">
                  <p className="text-[10px] text-slate-400">Utilized Budget</p>
                  <p className="font-semibold text-teal-700">
                    {formatInr(project.utilized_budget_inr)}
                  </p>
                </div>
              </div>
            </div>

            {/* Project Status / RAG / Renewal Controls */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Dashboard Metadata & Renewal Controls (2026–27)
                </h2>
                <button
                  onClick={handleProjectMetaSave}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save Changes
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Project RAG Status
                  </label>
                  <select
                    value={ragStatus}
                    onChange={(e) => setRagStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Green">Green (On Track)</option>
                    <option value="Amber">Amber (At Risk)</option>
                    <option value="Red">Red (Critical / Delayed)</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Renewal Status (2026–27)
                  </label>
                  <select
                    value={renewalStatus}
                    onChange={(e) => setRenewalStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option>Yet to submit the proposal</option>
                    <option>Submitted to partnerships</option>
                    <option>Submitted to the donor</option>
                    <option>Renewed</option>
                    <option>Not renewed</option>
                    <option>One-time project</option>
                    <option>Yet to update the status</option>
                    <option>Available for Pitch</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Utilized Budget (INR)
                  </label>
                  <input
                    type="number"
                    value={utilizedBudget}
                    onChange={(e) => setUtilizedBudget(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 text-xs mb-1">
                  RAG Reason / Remarks (visible to Partnerships & Admin)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Delayed due to 2nd tranche grant release or Panchayat approval pending..."
                  value={ragReason}
                  onChange={(e) => setRagReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Detailed MoU Line Items + Monthly Milestone Matrix */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-600" />
                  MoU Line Items & Monthly Gantt Matrix (Rural Devt - Detailed Projects)
                </h2>
                <p className="text-xs text-slate-500">
                  Alert column auto-computes Nirmaan&apos;s exact start/end deadline rules. Click any month cell to update activity plans!
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-3 min-w-[230px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                      Project Line Item (as per MoU)
                    </th>
                    <th className="px-3 py-3 min-w-[125px]">Execution</th>
                    <th className="px-3 py-3 min-w-[220px]">Automated Alert (Formula)</th>
                    <th className="px-3 py-3 whitespace-nowrap">Start → End</th>
                    <th className="px-3 py-3 min-w-[180px]">Status as on today</th>
                    {MONTHS.map((m) => (
                      <th key={m.key} className="px-2.5 py-3 min-w-[115px] border-l border-slate-100">
                        {m.label}
                      </th>
                    ))}
                    <th className="px-2 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lineItems.map((li) => (
                    <tr key={li.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-3 py-3 font-medium text-slate-900 sticky left-0 bg-white border-r border-slate-200">
                        {li.title}
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={li.execution_status}
                          onChange={(e) =>
                            handleLineItemUpdate(li.id, { executionStatus: e.target.value })
                          }
                          className="px-2 py-1 rounded border border-slate-200 bg-white text-xs font-medium"
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <AlertBadge alertText={li.computed_alert} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        <div>{li.start_date ? String(li.start_date).slice(0, 10) : "—"}</div>
                        <div className="text-slate-400">
                          → {li.end_date ? String(li.end_date).slice(0, 10) : "—"}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="text"
                          defaultValue={li.status_notes || ""}
                          placeholder="Add field update..."
                          onBlur={(e) => {
                            if (e.target.value !== (li.status_notes || "")) {
                              handleLineItemUpdate(li.id, { statusNotes: e.target.value });
                            }
                          }}
                          className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-teal-500 focus:bg-white bg-transparent text-xs"
                        />
                      </td>
                      {MONTHS.map((m) => {
                        const val = li.milestones?.[m.key] || "";
                        return (
                          <td
                            key={m.key}
                            onClick={() =>
                              setEditingCell({
                                itemId: li.id,
                                itemTitle: li.title,
                                monthKey: m.key,
                                monthLabel: m.label,
                                value: val,
                              })
                            }
                            className={`px-2.5 py-3 border-l border-slate-100 cursor-pointer transition-colors ${
                              val
                                ? "bg-teal-50/70 text-teal-900 hover:bg-teal-100"
                                : "text-slate-300 hover:bg-slate-100"
                            }`}
                          >
                            {val || "+"}
                          </td>
                        );
                      })}
                      <td className="px-2 py-3">
                        {(user?.role === "ADMIN" || user?.role === "OPERATIONS") && (
                          <button
                            onClick={() => handleDeleteLineItem(li.id)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Delete line item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add Line Item Form */}
            {(user?.role === "ADMIN" || user?.role === "OPERATIONS") && (
              <form
                onSubmit={handleAddLineItem}
                className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-end gap-3 text-xs"
              >
                <div className="flex-1 min-w-[220px]">
                  <label className="block font-semibold text-slate-600 mb-1">
                    Add New MoU Line Item
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Solar Streetlights - Procurement & Installation"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">End Date</label>
                  <input
                    type="date"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Budget (INR)</label>
                  <input
                    type="number"
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-28 px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Line Item
                </button>
              </form>
            )}
          </div>

          {/* Bottom Grid: Blob Storage Attachments + Activity Log */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                    <Paperclip className="w-4 h-4 text-teal-600" />
                    MoU, Vendor Quotations & Field Photos (Blob Storage)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Stored via Azure Blob SDK (Azurite local emulator)
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload File
                  <input type="file" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
              {attachments.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No documents uploaded yet. Upload MoU PDF, vendor quotation, or site photo.
                </p>
              ) : (
                <div className="space-y-2">
                  {attachments.map((att) => (
                    <a
                      key={att.id}
                      href={att.blob_url}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-teal-400 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{att.file_name}</p>
                        <p className="text-[11px] text-slate-400">
                          {Math.round(att.size_bytes / 1024)} KB · Uploaded by {att.uploaded_by_name}
                        </p>
                      </div>
                      <span className="text-teal-700 font-semibold">Download</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 text-sm mb-3">
                Project Audit & Activity Timeline
              </h2>
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {logs.length === 0 ? (
                  <p className="text-xs text-slate-400">No recent updates logged.</p>
                ) : (
                  logs.map((l) => (
                    <div key={l.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-800">
                          {l.actor_name} ({l.actor_role})
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(l.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{l.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Milestone Cell Editor Modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-2xl space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">
              Update {editingCell.monthLabel} Milestone
            </h3>
            <p className="text-xs text-slate-500">{editingCell.itemTitle}</p>
            <textarea
              rows={3}
              autoFocus
              placeholder="e.g., Collecting quotations from vendors, Procurement & handover, Q1 Report..."
              value={editingCell.value}
              onChange={(e) =>
                setEditingCell({ ...editingCell, value: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditingCell(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await handleLineItemUpdate(editingCell.itemId, {
                    milestones: { [editingCell.monthKey]: editingCell.value },
                  });
                  setEditingCell(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save Milestone
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
