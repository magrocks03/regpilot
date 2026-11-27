"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { UploadCloud, FileText, CheckCircle2, Loader2, AlertCircle, ArrowRight } from "lucide-react";
import { API, apiFetch } from "@/lib/api";
import { Card, PageHeader, SectionTitle } from "@/components/ui";

const STEPS = [
  "Reading PDF and splitting into clauses",
  "Extracting obligations (what, who, by when)",
  "Verifying clause citations against source text",
  "Mapping to policy handbook & control register",
  "Drafting policy updates and owner actions",
  "Verifier agent double-checking every finding",
];

type Circular = { id: number; title: string; regulator: string; filename: string; summary: string; uploaded_at: string };

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  function loadCirculars() {
    apiFetch(`${API}/circulars`).then((r) => r.json()).then(setCirculars);
  }
  useEffect(loadCirculars, []);

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 9000);
    return () => clearInterval(t);
  }, [loading]);

  async function upload() {
    if (!file) return;
    setLoading(true);
    setError("");
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await apiFetch(`${API}/circulars/upload`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      setResult(data);
      setFile(null);
      loadCirculars();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Ingest regulatory circular"
        subtitle="Upload an RBI, SEBI, IRDAI or DPDP document. AI agents extract obligations and map them to your controls."
      />

      <div className="grid lg:grid-cols-5 gap-6">
        <Card className="p-6 lg:col-span-3">
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files?.[0];
              if (f) setFile(f);
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
              drag ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
            }`}
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-white shadow-sm grid place-items-center mb-4">
              <UploadCloud className="w-6 h-6 text-indigo-500" />
            </div>
            <div className="font-medium text-slate-900">
              {file ? file.name : "Drop a PDF here, or click to browse"}
            </div>
            <div className="text-sm text-slate-500 mt-1">
              {file ? `${(file.size / 1024).toFixed(0)} KB` : "Circulars, master directions, regulations"}
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <button
            onClick={upload}
            disabled={!file || loading}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-medium py-3 rounded-xl transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
            {loading ? "Analysing…" : "Upload & analyse"}
          </button>

          {loading && (
            <ol className="mt-6 space-y-3">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-sm">
                  {i < step ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : i === step ? (
                    <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-slate-300" />
                  )}
                  <span className={i <= step ? "text-slate-900" : "text-slate-400"}>{s}</span>
                </li>
              ))}
            </ol>
          )}

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
              <AlertCircle className="w-4 h-4 mt-0.5" />
              {error}
            </div>
          )}

          {result && (
            <div className="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 p-4">
              <div className="flex items-center gap-2 font-medium text-emerald-800">
                <CheckCircle2 className="w-4 h-4" />
                {result.title}
              </div>
              <p className="text-sm text-emerald-700 mt-1">
                {result.obligations_found} obligations extracted and queued for compliance officer review.
              </p>
              <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-emerald-800 mt-3 hover:underline">
                Review findings <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <SectionTitle right={<span className="text-xs text-slate-500">{circulars.length}</span>}>
            Ingested circulars
          </SectionTitle>
          <div className="space-y-4">
            {circulars.length === 0 && <p className="text-sm text-slate-500">Nothing ingested yet.</p>}
            {circulars.map((c) => (
              <div key={c.id} className="flex gap-3">
                <div className="w-9 h-9 shrink-0 rounded-lg bg-slate-100 grid place-items-center">
                  <FileText className="w-4 h-4 text-slate-500" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{c.title}</div>
                  <div className="text-xs text-slate-500">
                    {c.regulator} · {c.uploaded_at?.replace("T", " ")}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{c.summary}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}