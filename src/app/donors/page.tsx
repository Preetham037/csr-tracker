"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, FileText, Mail, Phone, Plus, Search } from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";
import { formatInr } from "@/components/RagBadge";

interface DonorRow {
  id: number;
  name: string;
  sector: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  communication_channel: string;
  project_count: number;
  total_beneficiaries: number;
  total_budget_inr: number;
  verticals: string[];
}

export default function DonorsPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [donors, setDonors] = useState<DonorRow[]>([]);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: "",
    sector: "Technology",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
  });

  async function loadDonors() {
    const res = await fetch("/api/donors");
    if (res.ok) {
      const data = await res.json();
      setDonors(data.donors || []);
    }
  }

  useEffect(() => {
    loadDonors();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/donors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ name: "", sector: "Technology", contactName: "", contactEmail: "", contactPhone: "" });
      loadDonors();
    }
  }

  const filtered = donors.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell onUserLoaded={setUser}>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Corporate Donors Portfolio (1 Donor → Many Projects)
            </h1>
            <p className="text-sm text-slate-600">
              Donors communicate via email & phone only. Each donor can fund multiple projects across verticals; every project belongs to one donor strictly.
            </p>
          </div>
          {(user?.role === "PARTNERSHIP" || user?.role === "ADMIN") && (
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add / Update Donor
            </button>
          )}
        </div>

        {showAdd && (
          <form
            onSubmit={handleAdd}
            className="bg-white rounded-xl border border-slate-200 p-4 grid sm:grid-cols-5 gap-3 text-xs items-end"
          >
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Donor Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Contact Name</label>
              <input
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Phone</label>
              <input
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
            >
              Save Donor
            </button>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-3 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Filter donors by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 text-sm focus:outline-none"
          />
          <span className="text-xs text-slate-500 font-semibold">{filtered.length} donors</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{d.name}</h3>
                      <p className="text-[11px] text-slate-400">{d.communication_channel}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                    {d.project_count} Projects
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(d.verticals || []).map((v) => (
                    <span
                      key={v}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-100"
                    >
                      {v}
                    </span>
                  ))}
                </div>

                <div className="mt-3 text-xs text-slate-500 space-y-1">
                  {d.contact_email && (
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5" /> {d.contact_email}
                    </p>
                  )}
                  {d.contact_phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> {d.contact_phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-400">Impact: </span>
                  <span className="font-semibold text-slate-800">
                    {d.total_beneficiaries.toLocaleString("en-IN")} lives
                  </span>
                  <span className="text-slate-400 ml-2">· {formatInr(d.total_budget_inr)}</span>
                </div>
                <Link
                  href={`/reports?donorId=${d.id}`}
                  className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" /> Report
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
