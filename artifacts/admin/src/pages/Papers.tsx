import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface Paper {
  id: number;
  class: string;
  subject: string;
  board: string;
  title: string;
  totalMarks: number;
  duration: number;
  difficulty: string;
  isLocked: boolean;
  attemptCount?: number;
  uploadedAt: string;
  examType?: string;
  isPredicted?: boolean;
  predictedForYear?: number;
  accuracyScore?: number;
}

const DIFF_BADGE: Record<string, string> = {
  easy: "bg-green-100 text-green-700",
  moderate: "bg-yellow-100 text-yellow-700",
  hard: "bg-red-100 text-red-700",
};

export default function Papers() {
  const qc = useQueryClient();
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const { data: papers = [], isLoading } = useQuery<Paper[]>({
    queryKey: ["admin-papers"],
    queryFn: () => api.get("/admin/papers"),
  });

  const toggleLock = useMutation({
    mutationFn: (id: number) => api.patch(`/admin/papers/${id}/toggle-lock`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-papers"] }),
  });

  const deletePaper = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/papers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-papers"] }),
  });

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!formRef.current) return;
    const fd = new FormData(formRef.current);
    setUploading(true);
    setUploadMsg(null);

    try {
      const { getAdminToken } = await import("@/lib/api");
      const token = getAdminToken();
      const res = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/admin/papers`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      const qNote = data.sectionsExtracted ? "✓ Questions extracted" : `⚠ No questions extracted — ${data.extractionNote ?? "unknown reason"}`;
      const sNote = data.solutionsExtracted ? "✓ Solutions extracted" : "⚠ No solutions extracted";
      setUploadMsg(`Paper uploaded! ${qNote} · ${sNote}`);
      formRef.current.reset();
      qc.invalidateQueries({ queryKey: ["admin-papers"] });
    } catch (err: any) {
      setUploadMsg(`Error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="p-6 max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Exam Papers</h1>
          <p className="text-muted-foreground text-sm mt-1">{papers.length} papers uploaded</p>
        </div>
        <button
          onClick={() => setShowUpload(v => !v)}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors flex items-center gap-2"
        >
          {showUpload ? "✕ Cancel" : "+ Upload Paper"}
        </button>
      </div>

      {showUpload && (
        <div className="bg-card border border-border rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Upload Exam Paper</h2>
          <form ref={formRef} onSubmit={handleUpload} className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Class *</label>
              <select name="class" required className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground">
                <option value="">Select class</option>
                <option value="10">Class 10</option>
                <option value="11">Class 11</option>
                <option value="12">Class 12</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Board *</label>
              <select name="board" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground">
                <option value="CBSE">CBSE</option>
                <option value="ICSE">ICSE</option>
                <option value="State Board">State Board</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Subject *</label>
              <input name="subject" required placeholder="e.g. Mathematics" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Title *</label>
              <input name="title" required placeholder="e.g. CBSE 2024 Maths Paper 1" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Total Marks *</label>
              <input name="totalMarks" type="number" required placeholder="80" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Duration (minutes) *</label>
              <input name="duration" type="number" required placeholder="180" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Exam Type</label>
              <select name="examType" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground">
                <option value="">Board Exam (default)</option>
                <option value="JEE">JEE</option>
                <option value="NEET">NEET</option>
                <option value="CBSE">CBSE</option>
                <option value="ICSE">ICSE</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Difficulty</label>
              <select name="difficulty" className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground">
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="flex items-center gap-3 pt-6">
              <input type="checkbox" name="isLocked" id="isLocked" className="w-4 h-4" />
              <label htmlFor="isLocked" className="text-sm font-medium text-foreground">Locked (Pro only)</label>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Question Paper PDF</label>
              <input name="questionPaper" type="file" accept=".pdf" className="w-full text-sm text-muted-foreground" />
              <p className="text-xs text-muted-foreground mt-1">AI will extract questions automatically</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Solutions PDF</label>
              <input name="solutionPdf" type="file" accept=".pdf" className="w-full text-sm text-muted-foreground" />
              <p className="text-xs text-muted-foreground mt-1">AI will extract solutions automatically</p>
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1">Description (optional)</label>
              <textarea name="description" rows={2} placeholder="Brief description of this paper..." className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground resize-none" />
            </div>
            <div className="col-span-2 flex items-center gap-3">
              <button type="submit" disabled={uploading} className="bg-primary text-primary-foreground px-6 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                {uploading ? "Uploading & Extracting with AI..." : "Upload Paper"}
              </button>
              {uploadMsg && (
                <span className={`text-sm ${uploadMsg.startsWith("Error") ? "text-destructive" : "text-green-600"}`}>{uploadMsg}</span>
              )}
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Loading papers...</div>
      ) : papers.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">📄</p>
          <p className="text-lg font-medium">No papers yet</p>
          <p className="text-sm mt-1">Upload your first exam paper using the button above.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                {["Paper", "Exam Type", "Class", "Board", "Marks", "Duration", "Difficulty", "Attempts", "Status", "Actions"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {papers.map((p, i) => {
                const accuracyBadge = p.accuracyScore != null
                  ? p.accuracyScore >= 70 ? { bg: "bg-green-100 text-green-700", label: `${p.accuracyScore}%` }
                  : p.accuracyScore >= 50 ? { bg: "bg-yellow-100 text-yellow-700", label: `${p.accuracyScore}%` }
                  : { bg: "bg-red-100 text-red-700", label: `${p.accuracyScore}%` }
                  : null;
                return (
                  <tr key={p.id} className={`border-t border-border ${i % 2 === 0 ? "" : "bg-muted/20"} hover:bg-muted/40 transition-colors`}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground flex items-center gap-2 flex-wrap">
                        {p.title}
                        {p.isPredicted && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-700">✦ Predicted</span>
                        )}
                        {accuracyBadge && (
                          <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${accuracyBadge.bg}`}>{accuracyBadge.label}</span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{p.subject}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {p.examType ? (
                        <span className="text-xs font-medium text-primary">{p.examType}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-foreground">Class {p.class}</td>
                    <td className="px-4 py-3 text-foreground">{p.board}</td>
                    <td className="px-4 py-3 text-foreground">{p.totalMarks}</td>
                    <td className="px-4 py-3 text-foreground">{p.duration}m</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold capitalize ${DIFF_BADGE[p.difficulty] ?? "bg-gray-100 text-gray-700"}`}>{p.difficulty}</span>
                    </td>
                    <td className="px-4 py-3 text-foreground">{p.attemptCount ?? 0}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleLock.mutate(p.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${p.isLocked ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200" : "bg-green-100 text-green-700 hover:bg-green-200"}`}
                      >
                        {p.isLocked ? "🔒 Locked" : "🔓 Free"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete "${p.title}"? This will also delete all student attempts.`)) {
                            deletePaper.mutate(p.id);
                          }
                        }}
                        className="text-destructive hover:underline text-xs font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
