"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle,
  FileSpreadsheet,
  Mail,
  Phone,
  Plus,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";
import { formatInr } from "@/components/RagBadge";

interface Quotation {
  id: number;
  quotation_code: string;
  version: number;
  title: string;
  proposed_location: string | null;
  estimated_beneficiaries: number;
  total_amount_inr: number;
  line_items: Array<{ item: string; unitCost: number; qty: number; total: number }>;
  ground_notes: string | null;
  status: string;
  submitted_by_name: string;
  project_id: number | null;
  project_code: string | null;
}

interface Inquiry {
  id: number;
  inquiry_code: string;
  donor_name: string;
  donor_email: string | null;
  donor_phone: string | null;
  vertical_name: string;
  vertical_slug: string;
  title: string;
  donor_channel: string;
  donor_contact_summary: string;
  preferred_location: string | null;
  target_beneficiaries: number;
  indicative_budget_inr: number;
  expected_duration: string | null;
  status: string;
  linked_project_id: number | null;
  linked_project_code: string | null;
  created_by_name: string;
  assigned_ops_name: string | null;
  created_at: string;
  quotations: Quotation[];
}

interface AvailableProject {
  id: number;
  project_code: string;
  vertical_name: string;
  project_name: string;
  location_name: string;
  district: string | null;
  state: string | null;
  beneficiaries_count: number;
  estimated_budget_inr: number;
  project_lead: string | null;
  remarks: string | null;
  line_item_count: number;
}

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED_TO_OPS: "bg-amber-100 text-amber-800 border-amber-200",
  OPS_REVIEWING: "bg-indigo-100 text-indigo-800 border-indigo-200",
  QUOTATION_SHARED: "bg-blue-100 text-blue-800 border-blue-200",
  DONOR_APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CONVERTED_TO_PROJECT: "bg-teal-100 text-teal-900 border-teal-300",
  DECLINED: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function CollaborationPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [tab, setTab] = useState<"inquiries" | "available">("inquiries");
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [availableProjects, setAvailableProjects] = useState<AvailableProject[]>([]);
  const [verticals, setVerticals] = useState<Array<{ slug: string; name: string }>>([]);
  const [banner, setBanner] = useState<string | null>(null);

  // New Inquiry modal (Partnership)
  const [showNewInq, setShowNewInq] = useState(false);
  const [inqForm, setInqForm] = useState({
    donorName: "",
    donorEmail: "",
    donorPhone: "",
    donorChannel: "Email",
    verticalSlug: "rural-development",
    title: "",
    donorContactSummary: "",
    preferredLocation: "",
    targetBeneficiaries: "300",
    indicativeBudgetInr: "2000000",
    linkedProjectId: "",
  });

  // Submit Quotation modal (Operations)
  const [quoteTarget, setQuoteTarget] = useState<Inquiry | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    title: "",
    proposedLocation: "",
    proposedDistrict: "",
    estimatedBeneficiaries: "300",
    projectId: "",
    groundNotes: "",
    itemsText:
      "Need Assessment & Household Survey | 75000\nSolar Streetlights (15 units) | 337500\nRO Drinking Water Unit | 550000\nWomen Livelihood Support | 600000\nMonitoring & Quarterly Reporting | 150000",
  });

  async function loadAll() {
    const [inqRes, availRes, vRes] = await Promise.all([
      fetch("/api/inquiries"),
      fetch("/api/projects?availability=AVAILABLE"),
      fetch("/api/verticals"),
    ]);
    if (inqRes.ok) {
      const d = await inqRes.json();
      setInquiries(d.inquiries || []);
    }
    if (availRes.ok) {
      const d = await availRes.json();
      setAvailableProjects(d.projects || []);
    }
    if (vRes.ok) {
      const d = await vRes.json();
      setVerticals(d.verticals || []);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateInquiry(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...inqForm,
        targetBeneficiaries: Number(inqForm.targetBeneficiaries || 0),
        indicativeBudgetInr: Number(inqForm.indicativeBudgetInr || 0),
        linkedProjectId: inqForm.linkedProjectId || null,
      }),
    });
    if (res.ok) {
      setShowNewInq(false);
      setInqForm({
        donorName: "",
        donorEmail: "",
        donorPhone: "",
        donorChannel: "Email",
        verticalSlug: "rural-development",
        title: "",
        donorContactSummary: "",
        preferredLocation: "",
        targetBeneficiaries: "300",
        indicativeBudgetInr: "2000000",
        linkedProjectId: "",
      });
      setBanner("Donor requirement logged and routed to Operations Team.");
      loadAll();
    }
  }

  async function handleSubmitQuotation(e: React.FormEvent) {
    e.preventDefault();
    if (!quoteTarget) return;
    const parsedItems = quoteForm.itemsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [item, cost] = line.split("|").map((s) => s.trim());
        const total = Number(cost || 0);
        return { item, unitCost: total, qty: 1, total };
      });

    const res = await fetch("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inquiryId: quoteTarget.id,
        projectId: quoteForm.projectId ? Number(quoteForm.projectId) : null,
        title: quoteForm.title || `Ground Quotation: ${quoteTarget.title}`,
        proposedLocation: quoteForm.proposedLocation,
        proposedDistrict: quoteForm.proposedDistrict,
        estimatedBeneficiaries: Number(quoteForm.estimatedBeneficiaries || 0),
        groundNotes: quoteForm.groundNotes,
        lineItems: parsedItems,
      }),
    });
    if (res.ok) {
      setQuoteTarget(null);
      setBanner("Ground quotation submitted to Partnership Team!");
      loadAll();
    }
  }

  async function handleQuotationReview(quotationId: number, status: string) {
    const res = await fetch(`/api/quotations/${quotationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setBanner(`Quotation updated → ${status}`);
      loadAll();
    }
  }

  async function handleConvertToProject(inquiryId: number) {
    const res = await fetch(`/api/inquiries/${inquiryId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CONVERT_TO_PROJECT" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Conversion failed.");
      return;
    }
    setBanner(`Converted to active Single-Donor Project #${data.projectId}!`);
    loadAll();
  }

  const canLogInquiry = user?.role === "PARTNERSHIP" || user?.role === "ADMIN";
  const canSubmitQuote = user?.role === "OPERATIONS" || user?.role === "ADMIN";

  return (
    <AppShell onUserLoaded={setUser}>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Partnership ↔ Operations Workflow Hub
            </h1>
          </div>
          {canLogInquiry && (
            <button
              onClick={() => setShowNewInq(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" /> Log Donor Requirement (Email/Phone)
            </button>
          )}
        </div>

        {banner && (
          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium flex justify-between">
            <span>{banner}</span>
            <button onClick={() => setBanner(null)} className="underline cursor-pointer">
              Close
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200">
          <button
            onClick={() => setTab("inquiries")}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 cursor-pointer ${
              tab === "inquiries"
                ? "border-teal-600 text-teal-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Donor Inquiries & Quotations ({inquiries.length})
          </button>
          <button
            onClick={() => setTab("available")}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 cursor-pointer ${
              tab === "available"
                ? "border-teal-600 text-teal-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Available Projects Pool ({availableProjects.length})
          </button>
        </div>

        {tab === "inquiries" ? (
          <div className="space-y-4">
            {inquiries.map((inq) => {
              const latestQuote = inq.quotations?.[0];
              return (
                <div
                  key={inq.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {inq.inquiry_code}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE[inq.status] || STATUS_BADGE.SUBMITTED_TO_OPS
                          }`}
                        >
                          {inq.status.replace(/_/g, " ")}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          {inq.donor_channel === "Phone" ? (
                            <Phone className="w-3.5 h-3.5" />
                          ) : (
                            <Mail className="w-3.5 h-3.5" />
                          )}
                          Via {inq.donor_channel}
                        </span>
                        <span className="text-xs font-semibold text-teal-700">
                          {inq.vertical_name}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1.5">
                        {inq.donor_name} — {inq.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 max-w-3xl">
                        {inq.donor_contact_summary}
                      </p>
                      <div className="flex flex-wrap gap-4 text-xs text-slate-500 mt-2">
                        <span>Location: <b>{inq.preferred_location || "Flexible"}</b></span>
                        <span>Target Beneficiaries: <b>{inq.target_beneficiaries}</b></span>
                        <span>Indicative Budget: <b>{formatInr(inq.indicative_budget_inr)}</b></span>
                        <span>Logged by: <b>{inq.created_by_name}</b></span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {canSubmitQuote && inq.status !== "CONVERTED_TO_PROJECT" && (
                        <button
                          onClick={() => {
                            setQuoteTarget(inq);
                            setQuoteForm((q) => ({
                              ...q,
                              title: `Ground Quotation: ${inq.title}`,
                              proposedLocation: inq.preferred_location || "",
                              estimatedBeneficiaries: String(inq.target_beneficiaries || 300),
                              projectId: inq.linked_project_id ? String(inq.linked_project_id) : "",
                            }));
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Submit Ground Quotation
                        </button>
                      )}

                      {canLogInquiry &&
                        inq.status === "DONOR_APPROVED" && (
                          <button
                            onClick={() => handleConvertToProject(inq.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Convert to Single-Donor Project
                          </button>
                        )}

                      {inq.linked_project_id && inq.status === "CONVERTED_TO_PROJECT" && (
                        <Link
                          href={`/projects/${inq.linked_project_id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                        >
                          Open Active Project {inq.linked_project_code} <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Latest Quotation from Operations */}
                  {latestQuote && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-teal-800">
                            {latestQuote.quotation_code} (v{latestQuote.version})
                          </span>
                          <span className="ml-2 text-xs font-semibold text-slate-800">
                            {latestQuote.title}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-500">
                            by {latestQuote.submitted_by_name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-slate-900">
                            Total: {formatInr(latestQuote.total_amount_inr)}
                          </span>
                          {canLogInquiry &&
                            latestQuote.status === "SUBMITTED_TO_PARTNERSHIP" && (
                              <div className="flex gap-2">
                                <button
                                  onClick={() =>
                                    handleQuotationReview(
                                      latestQuote.id,
                                      "APPROVED_BY_DONOR"
                                    )
                                  }
                                  className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Mark Donor Approved
                                </button>
                                <button
                                  onClick={() =>
                                    handleQuotationReview(
                                      latestQuote.id,
                                      "REVISION_REQUESTED"
                                    )
                                  }
                                  className="px-3 py-1 rounded bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                                >
                                  Request Revision
                                </button>
                              </div>
                            )}
                        </div>
                      </div>

                      {latestQuote.ground_notes && (
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold">Ground Survey Notes:</span>{" "}
                          {latestQuote.ground_notes}
                        </p>
                      )}

                      {Array.isArray(latestQuote.line_items) &&
                        latestQuote.line_items.length > 0 && (
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {latestQuote.line_items.map((li, idx) => (
                              <div
                                key={idx}
                                className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs flex justify-between gap-2"
                              >
                                <span className="text-slate-700">{li.item}</span>
                                <span className="font-mono font-semibold text-slate-900 shrink-0">
                                  {formatInr(li.total)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Available Projects Pool */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {availableProjects.map((ap) => (
              <div
                key={ap.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                      <Sparkles className="w-3 h-3" /> AVAILABLE TO PITCH
                    </span>
                    <span className="font-mono text-xs text-slate-500">{ap.project_code}</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-2">
                    {ap.project_name} — {ap.location_name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ap.vertical_name} · {ap.district}, {ap.state} · Ops Lead: {ap.project_lead || "—"}
                  </p>
                  <p className="text-xs text-slate-600 mt-2">{ap.remarks}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="text-slate-500">Est. Budget: </span>
                    <span className="font-bold text-slate-900">
                      {formatInr(ap.estimated_budget_inr)}
                    </span>
                    <span className="text-slate-400 ml-2">
                      · {ap.beneficiaries_count} beneficiaries · {ap.line_item_count} deliverables
                    </span>
                  </div>
                  <Link
                    href={`/projects/${ap.id}`}
                    className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
                  >
                    Open / Allocate →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Donor Requirement Modal */}
      {showNewInq && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Log Donor Requirement (Email / Phone)
              </h2>
              <button onClick={() => setShowNewInq(false)} className="cursor-pointer text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInquiry} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Donor Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Qualcomm, Deloitte"
                    value={inqForm.donorName}
                    onChange={(e) => setInqForm({ ...inqForm, donorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Channel</label>
                  <select
                    value={inqForm.donorChannel}
                    onChange={(e) => setInqForm({ ...inqForm, donorChannel: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Email">Email</option>
                    <option value="Phone">Phone Call</option>
                    <option value="Meeting">Donor Meeting</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vertical</label>
                  <select
                    value={inqForm.verticalSlug}
                    onChange={(e) => setInqForm({ ...inqForm, verticalSlug: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {verticals.map((v) => (
                      <option key={v.slug} value={v.slug}>{v.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Link Available Project (Optional)
                  </label>
                  <select
                    value={inqForm.linkedProjectId}
                    onChange={(e) => setInqForm({ ...inqForm, linkedProjectId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">— Custom / New Site —</option>
                    {availableProjects.map((ap) => (
                      <option key={ap.id} value={ap.id}>
                        {ap.project_code} · {ap.location_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requirement Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Village Solar Streetlights & Water RO Proposal"
                  value={inqForm.title}
                  onChange={(e) => setInqForm({ ...inqForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Donor Email / Call Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Summarize what the donor requested over email or phone..."
                  value={inqForm.donorContactSummary}
                  onChange={(e) =>
                    setInqForm({ ...inqForm, donorContactSummary: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pref. Location</label>
                  <input
                    type="text"
                    value={inqForm.preferredLocation}
                    onChange={(e) =>
                      setInqForm({ ...inqForm, preferredLocation: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Beneficiaries</label>
                  <input
                    type="number"
                    value={inqForm.targetBeneficiaries}
                    onChange={(e) =>
                      setInqForm({ ...inqForm, targetBeneficiaries: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Budget (INR)</label>
                  <input
                    type="number"
                    value={inqForm.indicativeBudgetInr}
                    onChange={(e) =>
                      setInqForm({ ...inqForm, indicativeBudgetInr: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewInq(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
                >
                  Send to Operations
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit Quotation Modal (Operations) */}
      {quoteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Submit Ground Quotation for {quoteTarget.donor_name}
              </h2>
              <button onClick={() => setQuoteTarget(null)} className="cursor-pointer text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitQuotation} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quotation Title</label>
                <input
                  type="text"
                  required
                  value={quoteForm.title}
                  onChange={(e) => setQuoteForm({ ...quoteForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Proposed Village</label>
                  <input
                    type="text"
                    value={quoteForm.proposedLocation}
                    onChange={(e) =>
                      setQuoteForm({ ...quoteForm, proposedLocation: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">District</label>
                  <input
                    type="text"
                    value={quoteForm.proposedDistrict}
                    onChange={(e) =>
                      setQuoteForm({ ...quoteForm, proposedDistrict: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Beneficiaries</label>
                  <input
                    type="number"
                    value={quoteForm.estimatedBeneficiaries}
                    onChange={(e) =>
                      setQuoteForm({ ...quoteForm, estimatedBeneficiaries: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Itemized Line Items (Format: Description | Amount INR)
                </label>
                <textarea
                  rows={5}
                  value={quoteForm.itemsText}
                  onChange={(e) => setQuoteForm({ ...quoteForm, itemsText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Ground Feasibility Notes
                </label>
                <textarea
                  rows={2}
                  value={quoteForm.groundNotes}
                  onChange={(e) => setQuoteForm({ ...quoteForm, groundNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuoteTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                >
                  Submit Quotation to Partnerships
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
