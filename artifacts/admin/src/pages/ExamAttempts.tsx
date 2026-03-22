import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface Attempt {
  id: number;
  studentId: number;
  paperId: number;
  studentName: string | null;
  paperTitle: string | null;
  paperSubject: string | null;
  paperClass: string | null;
  score: number | null;
  totalMarks: number;
  status: string;
  timeTakenSeconds: number | null;
  startedAt: string;
  submittedAt: string | null;
}

function pctColor(pct: number) {
  if (pct >= 75) return "text-green-600";
  if (pct >= 50) return "text-yellow-600";
  return "text-red-600";
}

export default function ExamAttempts() {
  const { data: attempts = [], isLoading } = useQuery<Attempt[]>({
    queryKey: ["admin-exam-attempts"],
    queryFn: () => api.get("/admin/exam-attempts?limit=200"),
  });

  const submitted = attempts.filter(a => a.status === "submitted");
  const avgScore = submitted.length > 0
    ? Math.round(submitted.reduce((acc, a) => acc + (a.totalMarks > 0 ? ((a.score ?? 0) / a.totalMarks) * 100 : 0), 0) / submitted.length)
    : 0;

  return (
    <div className="p-6 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Exam Attempts</h1>
        <p className="text-muted-foreground text-sm mt-1">All student exam sessions across all papers</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Attempts", value: attempts.length, icon: "📝" },
          { label: "Submitted", value: submitted.length, icon: "✅" },
          { label: "In Progress", value: attempts.filter(a => a.status === "in_progress").length, icon: "⏱" },
          { label: "Avg Score", value: `${avgScore}%`, icon: "📊" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-4">
            <div className="text-2xl mb-1">{s.icon}</div>
            <div className="text-2xl font-bold text-foreground">{s.value}</div>
            <div className="text-sm text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Loading attempts...</div>
      ) : attempts.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">📋</p>
          <p className="text-lg font-medium">No exam attempts yet</p>
          <p className="text-sm mt-1">When students attempt papers, they'll appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                {["Student", "Paper", "Class", "Score", "Time Taken", "Status", "Date"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {attempts.map((a, i) => {
                const pct = a.totalMarks > 0 ? Math.round(((a.score ?? 0) / a.totalMarks) * 100) : 0;
                const mins = Math.floor((a.timeTakenSeconds ?? 0) / 60);
                const secs = (a.timeTakenSeconds ?? 0) % 60;
                return (
                  <tr key={a.id} className={`border-t border-border ${i % 2 === 0 ? "" : "bg-muted/20"} hover:bg-muted/40 transition-colors`}>
                    <td className="px-4 py-3 font-medium text-foreground">{a.studentName ?? `ID ${a.studentId}`}</td>
                    <td className="px-4 py-3">
                      <div className="text-foreground font-medium">{a.paperTitle ?? "Unknown"}</div>
                      <div className="text-xs text-muted-foreground">{a.paperSubject}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground">{a.paperClass ? `Class ${a.paperClass}` : "—"}</td>
                    <td className="px-4 py-3">
                      {a.status === "submitted" ? (
                        <span className={`font-bold ${pctColor(pct)}`}>
                          {a.score}/{a.totalMarks} <span className="text-xs">({pct}%)</span>
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {a.timeTakenSeconds ? `${mins}m ${secs}s` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold capitalize ${
                        a.status === "submitted" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                      }`}>{a.status.replace("_", " ")}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {new Date(a.submittedAt ?? a.startedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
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
