import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { useState } from "react";
import { api } from "@/lib/api";

const TYPE_COLORS: Record<string, string> = {
  doubt: "bg-blue-100 text-blue-700",
  note: "bg-yellow-100 text-yellow-700",
  exam: "bg-red-100 text-red-700",
  plan: "bg-green-100 text-green-700",
  revision: "bg-purple-100 text-purple-700",
};

const TYPE_ICONS: Record<string, string> = {
  doubt: "💬", note: "📝", exam: "📄", plan: "📅", revision: "🔄"
};

export default function StudentDetail() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<"overview" | "logs" | "notes">("overview");
  const [logFilter, setLogFilter] = useState("all");
  const [deleting, setDeleting] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [togglingPlan, setTogglingPlan] = useState(false);
  const [planMsg, setPlanMsg] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-student", id],
    queryFn: () => api.student(parseInt(id!))
  });

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.deleteStudent(parseInt(id!));
      qc.invalidateQueries({ queryKey: ["admin-students"] });
      navigate("/students");
    } catch (e: any) {
      alert("Failed to delete: " + e.message);
    }
    setDeleting(false);
  }

  async function togglePlan() {
    if (!student) return;
    setTogglingPlan(true);
    setPlanMsg("");
    try {
      const isPro = student.plan === "paid";
      if (isPro) {
        await api.downgradePlan(student.id);
        setPlanMsg("✅ Downgraded to Free");
      } else {
        await api.upgradePlan(student.id);
        setPlanMsg("✅ Upgraded to Pro!");
      }
      await refetch();
      qc.invalidateQueries({ queryKey: ["admin-students"] });
    } catch (e: any) {
      setPlanMsg("❌ Failed: " + e.message);
    }
    setTogglingPlan(false);
    setTimeout(() => setPlanMsg(""), 3000);
  }

  if (isLoading) return (
    <div className="p-8 text-center text-muted-foreground">Loading student...</div>
  );
  if (!data) return null;

  const { student, logs, notes, doubts } = data;
  const filteredLogs = logFilter === "all" ? logs : logs.filter((l: any) => l.type === logFilter);
  const isPro = student.plan === "paid";

  return (
    <div className="p-6 max-w-5xl">
      {/* Back */}
      <button onClick={() => navigate("/students")} className="text-sm text-muted-foreground hover:text-foreground mb-5 flex items-center gap-1">
        ← Back to students
      </button>

      {/* Header */}
      <div className="bg-card border border-border rounded-xl p-6 mb-5">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="text-primary font-bold text-2xl">{student.fullName[0]?.toUpperCase()}</span>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-foreground">{student.fullName}</h1>
              {isPro && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 border border-yellow-200">
                  ⭐ Pro
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${student.class === "10" || student.class === "12" ? "bg-red-100 text-red-700" : "bg-muted text-muted-foreground"}`}>
                Class {student.class}{(student.class === "10" || student.class === "12") ? " 🎯" : ""}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">{student.board}</span>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{student.schoolName}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2">
            {/* ✅ Pro toggle button */}
            <button
              onClick={togglePlan}
              disabled={togglingPlan}
              className={`text-sm px-4 py-1.5 rounded-lg font-semibold transition-colors disabled:opacity-50 ${
                isPro
                  ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200 border border-yellow-200"
                  : "bg-green-100 text-green-700 hover:bg-green-200 border border-green-200"
              }`}
            >
              {togglingPlan ? "Updating..." : isPro ? "⭐ Revoke Pro" : "⚡ Activate Pro"}
            </button>
            <button
              onClick={() => setConfirmDel(true)}
              className="text-sm px-3 py-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 font-medium transition-colors"
            >
              Delete
            </button>
          </div>
        </div>

        {/* Plan status message */}
        {planMsg && (
          <div className="mt-3 text-sm font-medium text-center py-2 rounded-lg bg-muted">
            {planMsg}
          </div>
        )}

        {/* Plan status banner */}
        <div className={`mt-4 rounded-lg p-3 flex items-center gap-3 ${isPro ? "bg-yellow-50 border border-yellow-200" : "bg-muted border border-border"}`}>
          <span className="text-lg">{isPro ? "⭐" : "🆓"}</span>
          <div className="flex-1">
            <p className={`text-sm font-semibold ${isPro ? "text-yellow-700" : "text-muted-foreground"}`}>
              {isPro ? "Eden Pro — Active" : "Free Plan"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isPro
                ? "Unlimited papers, Socratic chat, parent reports, all features"
                : "5 papers/subject, basic planner, limited notes"}
            </p>
          </div>
          {student.planActivatedAt && (
            <p className="text-xs text-muted-foreground">
              Since {new Date(student.planActivatedAt).toLocaleDateString("en-IN")}
            </p>
          )}
        </div>

        {confirmDel && (
          <div className="mt-4 bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-center gap-4">
            <div className="flex-1">
              <p className="text-sm font-semibold text-destructive">Permanently delete {student.fullName}?</p>
              <p className="text-xs text-muted-foreground mt-1">This will delete all their data. This cannot be undone.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={handleDelete} disabled={deleting} className="text-xs px-3 py-1.5 rounded-lg bg-destructive text-white font-medium hover:opacity-80 disabled:opacity-50">
                {deleting ? "Deleting..." : "Yes, Delete"}
              </button>
              <button onClick={() => setConfirmDel(false)} className="text-xs px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:bg-muted/80">Cancel</button>
            </div>
          </div>
        )}

        {/* Stats row */}
        <div className="grid grid-cols-4 gap-3 mt-5 pt-5 border-t border-border">
          {[
            { label: "Eden Score", value: student.edenScore, icon: "⭐" },
            { label: "AI Logs", value: logs.length, icon: "🤖" },
            { label: "Notes", value: notes.length, icon: "📝" },
            { label: "Doubts", value: doubts.length, icon: "💬" },
          ].map(s => (
            <div key={s.label} className="text-center">
              <p className="text-2xl mb-1">{s.icon}</p>
              <p className="text-xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-5">
        {(["overview", "logs", "notes"] as const).map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${activeTab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {t === "overview" ? "👤 Overview" : t === "logs" ? "🤖 AI Logs" : "📝 Notes"}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "overview" && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-foreground">Profile Details</h3>
          {[
            ["Full Name", student.fullName],
            ["Class", `Class ${student.class}`],
            ["Board", student.board],
            ["School", student.schoolName],
            ["Parent WhatsApp", student.parentWhatsapp],
            ["Plan", isPro ? "⭐ Eden Pro" : "🆓 Free"],
            ["Joined", new Date(student.createdAt).toLocaleDateString("en-IN", { dateStyle: "long" })],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-4 items-start text-sm border-b border-border pb-3 last:border-0 last:pb-0">
              <span className="text-muted-foreground w-32 flex-shrink-0">{k}</span>
              <span className="text-foreground font-medium">{v}</span>
            </div>
          ))}
        </div>
      )}

      {activeTab === "logs" && (
        <div>
          <div className="flex gap-2 mb-4 flex-wrap">
            {["all", "doubt", "note", "exam", "plan"].map(t => (
              <button key={t} onClick={() => setLogFilter(t)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${logFilter === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                {t === "all" ? "All" : `${TYPE_ICONS[t] ?? ""} ${t}`}
              </button>
            ))}
          </div>
          {filteredLogs.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No AI logs yet</div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log: any) => (
                <div key={log.id} className="bg-card border border-border rounded-xl p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${TYPE_COLORS[log.type] ?? "bg-muted text-muted-foreground"}`}>
                      {TYPE_ICONS[log.type] ?? "🤖"} {log.type}
                    </span>
                    {log.subject && <span className="text-xs text-muted-foreground">{log.subject}</span>}
                    {log.topic && <span className="text-xs text-muted-foreground">· {log.topic}</span>}
                    <span className="ml-auto text-xs text-muted-foreground">{new Date(log.createdAt).toLocaleString("en-IN")}</span>
                  </div>
                  {log.prompt && (
                    <div className="mb-2">
                      <p className="text-xs font-semibold text-muted-foreground mb-1">Prompt</p>
                      <p className="text-xs text-foreground bg-muted/40 rounded-lg p-2 line-clamp-2">{log.prompt}</p>
                    </div>
                  )}
                  {log.response && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground mb-1">AI Response (preview)</p>
                      <p className="text-xs text-foreground bg-primary/5 rounded-lg p-2 line-clamp-3">{log.response}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "notes" && (
        <div className="space-y-3">
          {notes.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No notes generated yet</div>
          ) : notes.map((note: any) => (
            <div key={note.id} className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700">{note.subject}</span>
                <span className="text-sm font-semibold text-foreground">{note.topic}</span>
                <span className="ml-auto text-xs text-muted-foreground">{new Date(note.createdAt).toLocaleDateString("en-IN")}</span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-3">{note.content}</p>
              {note.keyTerms && note.keyTerms.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {note.keyTerms.slice(0, 5).map((t: string) => (
                    <span key={t} className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{t}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}