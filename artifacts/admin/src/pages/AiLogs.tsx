import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation } from "wouter";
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

export default function AiLogs() {
  const [, navigate] = useLocation();
  const [typeFilter, setTypeFilter] = useState("all");
  const [limit, setLimit] = useState(100);
  const [search, setSearch] = useState("");

  const { data: logs = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-ai-logs", typeFilter, limit],
    queryFn: () => api.aiLogs({ type: typeFilter === "all" ? undefined : typeFilter, limit }),
  });

  const filtered = search
    ? logs.filter((l: any) =>
        l.studentName?.toLowerCase().includes(search.toLowerCase()) ||
        l.topic?.toLowerCase().includes(search.toLowerCase()) ||
        l.subject?.toLowerCase().includes(search.toLowerCase())
      )
    : logs;

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">AI Logs</h1>
          <p className="text-sm text-muted-foreground mt-1">All AI interactions across the platform</p>
        </div>
        <button onClick={() => refetch()} className="text-sm px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted transition-colors">
          🔄 Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5 flex-wrap items-center">
        <input
          type="search"
          placeholder="Search student, subject, topic..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-48 h-9 px-3 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <div className="flex gap-1">
          {["all", "doubt", "note", "exam", "plan"].map(t => (
            <button key={t} onClick={() => setTypeFilter(t)}
              className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${typeFilter === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
              {t === "all" ? "All" : `${TYPE_ICONS[t] ?? ""} ${t}`}
            </button>
          ))}
        </div>
        <select value={limit} onChange={e => setLimit(Number(e.target.value))}
          className="h-9 px-3 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring">
          <option value={50}>Last 50</option>
          <option value={100}>Last 100</option>
          <option value={250}>Last 250</option>
          <option value={500}>Last 500</option>
        </select>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">Loading logs...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-4xl mb-2">📭</p>
          <p className="text-muted-foreground">No AI logs found</p>
          <p className="text-sm text-muted-foreground mt-1">Logs appear here when students use any AI feature</p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground mb-3">Showing {filtered.length} logs</p>
          {filtered.map((log: any) => (
            <div key={log.id} className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 text-base">
                  {TYPE_ICONS[log.type] ?? "🤖"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${TYPE_COLORS[log.type] ?? "bg-muted text-muted-foreground"}`}>
                      {log.type}
                    </span>
                    {log.studentName && (
                      <button
                        onClick={() => navigate(`/students/${log.studentId}`)}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        {log.studentName}
                      </button>
                    )}
                    {log.studentClass && (
                      <span className="text-xs text-muted-foreground">Class {log.studentClass}</span>
                    )}
                    {log.studentBoard && (
                      <span className="text-xs text-muted-foreground">· {log.studentBoard}</span>
                    )}
                    <span className="ml-auto text-xs text-muted-foreground flex-shrink-0">
                      {new Date(log.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                    {log.subject && <span className="font-medium">{log.subject}</span>}
                    {log.topic && <span>· {log.topic}</span>}
                  </div>
                  {log.prompt && (
                    <p className="text-xs text-foreground bg-muted/30 rounded-lg px-2.5 py-1.5 line-clamp-1">
                      <span className="font-semibold text-muted-foreground">Q: </span>{log.prompt}
                    </p>
                  )}
                  {log.response && (
                    <p className="text-xs text-muted-foreground bg-primary/5 rounded-lg px-2.5 py-1.5 mt-1 line-clamp-1">
                      <span className="font-semibold">A: </span>{log.response}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
