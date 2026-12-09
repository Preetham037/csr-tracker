"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RagBadge } from "@/components/RagBadge";

interface PreviewProject {
  index: number;
  verticalName: string;
  donor: string;
  projectName: string;
  locationName: string;
  district: string | null;
  state: string | null;
  beneficiariesCount: number;
  ragStatus: string;
  lineItemCount: number;
  milestoneCount: number;
}

interface PreviewResult {
  fileName: string;
  sizeBytes: number;
  detectedSheets: string[];
  verticalsMatched: string[];
  projectCount: number;
  totalLineItems: number;
  totalMilestones: number;
  warnings: string[];
  sampleProjects: PreviewProject[];
}

interface CommitResult {
  imported: boolean;
  fileName: string;
  blobProvider: string;
  createdProjects: number;
  updatedProjects: number;
  importedLineItems: number;
}

export default function ImportPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [excludedIndices, setExcludedIndices] = useState<number[]>([]);
  const [commitResult, setCommitResult] = useState<CommitResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetUploadState() {
    setFile(null);
    setPreview(null);
    setExcludedIndices([]);
    setCommitResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handlePreview(selectedFile: File) {
    setFile(selectedFile);
    setExcludedIndices([]);
    setCommitResult(null);
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      const res = await fetch("/api/import/excel?mode=preview", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to parse workbook.");
      } else {
        setPreview(data);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("excludedIndices", JSON.stringify(excludedIndices));
      const res = await fetch("/api/import/excel?mode=commit", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Save changes failed.");
      } else {
        setCommitResult(data);
        setPreview(null);
        setFile(null);
        setExcludedIndices([]);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const excludedSet = new Set(excludedIndices);
  const visibleProjects = preview
    ? preview.sampleProjects.filter((p) => !excludedSet.has(p.index))
    : [];
  const activeLineItems = visibleProjects.reduce((sum, p) => sum + p.lineItemCount, 0);
  const activeMilestones = visibleProjects.reduce((sum, p) => sum + p.milestoneCount, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Smart Nirmaan Spreadsheet Upload & Sync
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Upload any Nirmaan-format <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">.xlsx</code> workbook (e.g. <span className="font-semibold">Rural Devt - Dashboard</span> + <span className="font-semibold">Rural Devt - Detailed Projects</span>) to automatically parse grouped MoU line items, monthly milestones, and populate PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/samples/Rural_Devt_Demo_Upload.xlsx"
              download
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Download className="w-4 h-4 text-teal-600" />
              Sample Rural Devt .xlsx
            </a>
            <a
              href="/api/export/excel?verticalSlug=rural-development"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Live Rural Devt .xlsx
            </a>
          </div>
        </div>

        {/* Dropzone */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) handlePreview(dropped);
          }}
          className="block bg-white border-2 border-dashed border-teal-400/70 hover:border-teal-600 rounded-2xl p-10 text-center cursor-pointer transition-colors"
        >
          <UploadCloud className="w-10 h-10 text-teal-600 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-900">
            {file ? `Selected: ${file.name}` : "Drop Nirmaan CSR Excel Workbook (.xlsx / .xls) or click to browse"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Supports multi-sheet workbooks across all 7 verticals · Handles grouped MoU line-item blocks · Archives original file in Azurite Blob Storage
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePreview(f);
            }}
          />
        </label>

        {loading && (
          <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 font-medium">
            Processing Excel workbook...
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {commitResult && (
          <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Workbook Imported & Populated Successfully!
            </div>
            <p className="text-xs">
              File <b>{commitResult.fileName}</b> archived via <b>{commitResult.blobProvider}</b>:{" "}
              <b>{commitResult.createdProjects}</b> projects created,{" "}
              <b>{commitResult.updatedProjects}</b> projects updated,{" "}
              <b>{commitResult.importedLineItems}</b> MoU line items & monthly milestones synced.
            </p>
            <div className="pt-1">
              <Link
                href="/projects?vertical=rural-development"
                className="inline-block px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
              >
                View Populated Projects →
              </Link>
            </div>
          </div>
        )}

        {preview && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  Import Preview: {preview.fileName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Detected {preview.detectedSheets.length} sheets · Verticals:{" "}
                  <b>{preview.verticalsMatched.join(", ") || "Rural Development"}</b>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={resetUploadState}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Discard Changes
                </button>
                <button
                  type="button"
                  onClick={handleCommit}
                  disabled={loading || visibleProjects.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Save className="w-4 h-4" />
                  Save Changes
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-slate-50 border-b border-slate-200 text-center">
              <div>
                <p className="text-xs text-slate-500">Parsed Projects</p>
                <p className="text-2xl font-bold text-slate-900">{visibleProjects.length}</p>
                {excludedIndices.length > 0 && (
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    {excludedIndices.length} removed from upload
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">MoU Line Items</p>
                <p className="text-2xl font-bold text-teal-700">{activeLineItems}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Monthly Milestones</p>
                <p className="text-2xl font-bold text-sky-700">{activeMilestones}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Single-Donor Warnings</p>
                <p className="text-2xl font-bold text-amber-600">{preview.warnings.length}</p>
              </div>
            </div>

            {preview.warnings.length > 0 && (
              <div className="p-4 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 space-y-1">
                <p className="font-bold">Validation Notices:</p>
                {preview.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Vertical</th>
                    <th className="px-4 py-2.5">Single Donor</th>
                    <th className="px-4 py-2.5">Project</th>
                    <th className="px-4 py-2.5">Location</th>
                    <th className="px-4 py-2.5 text-right">Beneficiaries</th>
                    <th className="px-4 py-2.5 text-right">MoU Line Items</th>
                    <th className="px-4 py-2.5">RAG</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleProjects.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        All records were removed from this upload preview.{" "}
                        <button
                          type="button"
                          onClick={() => setExcludedIndices([])}
                          className="text-teal-700 font-semibold underline cursor-pointer ml-1"
                        >
                          Restore records
                        </button>{" "}
                        or click <span className="font-semibold">Discard Changes</span> to upload another file.
                      </td>
                    </tr>
                  ) : (
                    visibleProjects.map((sp) => (
                      <tr key={sp.index} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-700">{sp.verticalName}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{sp.donor}</td>
                        <td className="px-4 py-2.5">{sp.projectName}</td>
                        <td className="px-4 py-2.5">
                          {sp.locationName}
                          {sp.district ? `, ${sp.district}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{sp.beneficiariesCount}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{sp.lineItemCount}</td>
                        <td className="px-4 py-2.5">
                          <RagBadge status={sp.ragStatus} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExcludedIndices((prev) =>
                                prev.includes(sp.index) ? prev : [...prev, sp.index]
                              )
                            }
                            title="Remove this record before saving"
                            aria-label={`Remove ${sp.locationName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
