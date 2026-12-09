"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Download,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";
import { formatInr, RagBadge } from "@/components/RagBadge";

interface Vertical {
  id: number;
  slug: string;
  name: string;
  code: string;
}

interface ProjectRow {
  id: number;
  project_code: string;
  vertical_slug: string;
  vertical_name: string;
  donor_id: number | null;
  donor_name: string | null;
  availability_status: string;
  s_no: number | null;
  project_name: string;
  location_name: string;
  district: string | null;
  state: string | null;
  beneficiaries_count: number;
  project_lead: string | null;
  partnership_manager: string | null;
  mou_duration: string | null;
  execution_status: string;
  rag_status: string;
  renewal_status: string;
  approved_budget_inr: number;
  estimated_budget_inr: number;
  line_item_count: number;
  completed_line_items: number;
  red_line_items: number;
}

function ProjectsContent() {
  const searchParams = useSearchParams();
  const initialVertical = searchParams.get("vertical") || "rural-development";

  const [user, setUser] = useState<CurrentUser | null>(null);
  const [verticals, setVerticals] = useState<Vertical[]>([]);
  const [selectedVertical, setSelectedVertical] = useState(initialVertical);
  const [availability, setAvailability] = useState("ALL");
  const [ragFilter, setRagFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Modal
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newProj, setNewProj] = useState({
    verticalSlug: initialVertical === "all" ? "rural-development" : initialVertical,
    availabilityStatus: "ONGOING",
    donorName: "",
    projectName: "Village Adoption Program",
    locationName: "",
    district: "",
    state: "Telangana",
    beneficiariesCount: "250",
    projectLead: "",
    partnershipManager: "",
    mouDuration: "1st April 2026 to 31st March 2027",
    estimatedBudgetInr: "1500000",
    lineItemTitles: "Need Assessment & Baseline Survey\nSolar Streetlights Installation\nMonitoring & Quarterly Reporting",
  });

  useEffect(() => {
    fetch("/api/verticals")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.verticals && setVerticals(d.verticals));
  }, []);

  async function loadProjects() {
    setLoading(true);
    const qs = new URLSearchParams();
    if (selectedVertical !== "all") qs.set("verticalSlug", selectedVertical);
    if (availability !== "ALL") qs.set("availability", availability);
    if (ragFilter !== "ALL") qs.set("ragStatus", ragFilter);
    if (search.trim()) qs.set("search", search.trim());

    const res = await fetch(`/api/projects?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setProjects(data.projects || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadProjects();
  }, [selectedVertical, availability, ragFilter]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const items = newProj.lineItemTitles
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((title) => ({ title, executionStatus: "Not Started" }));

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verticalSlug: newProj.verticalSlug,
          availabilityStatus: newProj.availabilityStatus,
          donorName:
            newProj.availabilityStatus === "AVAILABLE" ? null : newProj.donorName,
          projectName: newProj.projectName,
          locationName: newProj.locationName,
          district: newProj.district,
          state: newProj.state,
          beneficiariesCount: Number(newProj.beneficiariesCount || 0),
          projectLead: newProj.projectLead || user?.name,
          partnershipManager: newProj.partnershipManager,
          mouDuration: newProj.mouDuration,
          estimatedBudgetInr: Number(newProj.estimatedBudgetInr || 0),
          lineItems: items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Could not create project.");
        setSaving(false);
        return;
      }
      setShowCreate(false);
      setSaving(false);
      setSelectedVertical(newProj.verticalSlug);
      loadProjects();
    } catch (err) {
      setFormError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <AppShell onUserLoaded={setUser}>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Vertical Projects & MoU Tracker
            </h1>
            <p className="text-sm text-slate-600">
              Replicates <span className="font-semibold">Rural Devt - Dashboard</span> & all 7 verticals. Click any project for line-item & monthly Gantt tracking.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/export/excel?verticalSlug=${selectedVertical}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Download className="w-4 h-4 text-teal-600" />
              Export Vertical .xlsx
            </a>
            <button
              onClick={() => {
                setNewProj((p) => ({
                  ...p,
                  verticalSlug:
                    selectedVertical === "all" ? "rural-development" : selectedVertical,
                  availabilityStatus:
                    user?.role === "OPERATIONS" ? "AVAILABLE" : "ONGOING",
                }));
                setShowCreate(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        </div>

        {/* Vertical Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedVertical("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
              selectedVertical === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
          >
            All Verticals
          </button>
          {verticals.map((v) => (
            <button
              key={v.id}
              onClick={() => setSelectedVertical(v.slug)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                selectedVertical === v.slug
                  ? "bg-teal-600 text-white border-teal-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {v.name}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search donor, village/school, district, or project code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadProjects()}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-teal-500"
            />
          </div>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available (Ready to Pitch)</option>
            <option value="ONGOING">Ongoing (Allocated)</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <select
            value={ragFilter}
            onChange={(e) => setRagFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white font-medium"
          >
            <option value="ALL">All RAG Health</option>
            <option value="Red">Red (Off Track)</option>
            <option value="Amber">Amber (At Risk)</option>
            <option value="Green">Green (On Track)</option>
            <option value="Completed">Completed</option>
          </select>
          <button
            onClick={loadProjects}
            className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer hover:bg-slate-800"
          >
            Apply
          </button>
        </div>

        {/* Projects Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing <span className="font-bold text-slate-900">{projects.length}</span> projects
            </span>
            <span className="text-[11px] text-slate-500">
              Single-Donor Constraint Active: 1 Donor → Many Projects | 1 Project → 1 Donor Max
            </span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading projects...</div>
          ) : projects.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No projects match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-3">Code / S.No</th>
                    <th className="px-3 py-3">Donor (Single)</th>
                    <th className="px-3 py-3">Project & Location</th>
                    <th className="px-3 py-3">District / State</th>
                    <th className="px-3 py-3 text-right">Beneficiaries</th>
                    <th className="px-3 py-3">Leads (Ops / PM)</th>
                    <th className="px-3 py-3">Line Items</th>
                    <th className="px-3 py-3">RAG</th>
                    <th className="px-3 py-3">Renewal 2026-27</th>
                    <th className="px-3 py-3 text-right">Budget</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projects.map((p) => {
                    const pct =
                      p.line_item_count > 0
                        ? Math.round((p.completed_line_items / p.line_item_count) * 100)
                        : p.rag_status === "Completed"
                        ? 100
                        : 0;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/90 transition-colors">
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-slate-700">
                            {p.project_code}
                          </div>
                          <div className="text-[10px] text-slate-400">#{p.s_no || p.id}</div>
                        </td>
                        <td className="px-3 py-3">
                          {p.availability_status === "AVAILABLE" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                              <Sparkles className="w-3 h-3" />
                              Available Pool
                            </span>
                          ) : (
                            <span className="font-semibold text-slate-900">
                              {p.donor_name || "—"}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 max-w-[230px]">
                          <Link
                            href={`/projects/${p.id}`}
                            className="font-semibold text-teal-700 hover:underline block truncate"
                          >
                            {p.location_name}
                          </Link>
                          <div className="text-[11px] text-slate-500 truncate">
                            {p.project_name} · {p.vertical_name}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <div>{p.district || "—"}</div>
                          <div className="text-[11px] text-slate-400">{p.state || ""}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-medium">
                          {p.beneficiaries_count.toLocaleString("en-IN")}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <div>Ops: {p.project_lead || "—"}</div>
                          <div className="text-[11px] text-slate-400">
                            PM: {p.partnership_manager || "—"}
                          </div>
                        </td>
                        <td className="px-3 py-3 min-w-[120px]">
                          {p.line_item_count > 0 ? (
                            <div>
                              <div className="flex justify-between text-[11px] mb-1">
                                <span>
                                  {p.completed_line_items}/{p.line_item_count}
                                </span>
                                {p.red_line_items > 0 && (
                                  <span className="text-red-600 font-bold">
                                    {p.red_line_items} Red
                                  </span>
                                )}
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-teal-600 rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">0 items</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <RagBadge status={p.rag_status} />
                        </td>
                        <td className="px-3 py-3 text-slate-600 max-w-[140px] truncate">
                          {p.renewal_status}
                        </td>
                        <td className="px-3 py-3 text-right font-mono">
                          {formatInr(
                            p.availability_status === "AVAILABLE"
                              ? p.estimated_budget_inr
                              : p.approved_budget_inr
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Link
                            href={`/projects/${p.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-teal-600 hover:text-white text-slate-700 font-semibold transition-colors"
                          >
                            Track <ExternalLink className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Create CSR Project / Available Proposal
              </h2>
              <button
                onClick={() => setShowCreate(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vertical</label>
                  <select
                    value={newProj.verticalSlug}
                    onChange={(e) =>
                      setNewProj({ ...newProj, verticalSlug: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {verticals.map((v) => (
                      <option key={v.slug} value={v.slug}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Project Pool Mode
                  </label>
                  <select
                    value={newProj.availabilityStatus}
                    onChange={(e) =>
                      setNewProj({ ...newProj, availabilityStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="AVAILABLE">Available (Unallocated - Ops Pool)</option>
                    <option value="ONGOING">Ongoing (Single Donor Assigned)</option>
                  </select>
                </div>
              </div>

              {newProj.availabilityStatus !== "AVAILABLE" && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Single Donor Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Opentext, Servicenow, Arcesium"
                    value={newProj.donorName}
                    onChange={(e) => setNewProj({ ...newProj, donorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newProj.projectName}
                    onChange={(e) =>
                      setNewProj({ ...newProj, projectName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Village / School / Location *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Rampur Village"
                    value={newProj.locationName}
                    onChange={(e) =>
                      setNewProj({ ...newProj, locationName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">District</label>
                  <input
                    type="text"
                    value={newProj.district}
                    onChange={(e) => setNewProj({ ...newProj, district: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    value={newProj.state}
                    onChange={(e) => setNewProj({ ...newProj, state: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Beneficiaries
                  </label>
                  <input
                    type="number"
                    value={newProj.beneficiariesCount}
                    onChange={(e) =>
                      setNewProj({ ...newProj, beneficiariesCount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Project Lead (Ops)
                  </label>
                  <input
                    type="text"
                    value={newProj.projectLead}
                    onChange={(e) =>
                      setNewProj({ ...newProj, projectLead: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Partnership Mgr
                  </label>
                  <input
                    type="text"
                    value={newProj.partnershipManager}
                    onChange={(e) =>
                      setNewProj({ ...newProj, partnershipManager: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Est. Budget (INR)
                  </label>
                  <input
                    type="number"
                    value={newProj.estimatedBudgetInr}
                    onChange={(e) =>
                      setNewProj({ ...newProj, estimatedBudgetInr: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Initial MoU Line Items (one per line)
                </label>
                <textarea
                  rows={4}
                  value={newProj.lineItemTitles}
                  onChange={(e) =>
                    setNewProj({ ...newProj, lineItemTitles: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-[11px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                >
                  {saving ? "Saving..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading projects...</div>}>
      <ProjectsContent />
    </Suspense>
  );
}
