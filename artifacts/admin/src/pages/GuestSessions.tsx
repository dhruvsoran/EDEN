import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface GuestSession {
  id: number;
  guestId: string;
  class: string;
  subject: string;
  score: number;
  converted: boolean;
  studentId: number | null;
  createdAt: string;
}

export default function GuestSessions() {
  const { data, isLoading } = useQuery<{ sessions: GuestSession[]; stats: { total: number; converted: number } }>({
    queryKey: ["guest-sessions"],
    queryFn: () => api.get("/admin/guest-sessions"),
  });

  const sessions = data?.sessions ?? [];
  const stats = data?.stats ?? { total: 0, converted: 0 };
  const convRate = stats.total > 0 ? Math.round((stats.converted / stats.total) * 100) : 0;

  return (
    <div className="p-6 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Guest Sessions</h1>
        <p className="text-muted-foreground text-sm mt-1">Diagnostic tests taken by users who haven't signed up</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total Sessions", value: stats.total, icon: "👥" },
          { label: "Converted", value: stats.converted, icon: "✅" },
          { label: "Conversion Rate", value: `${convRate}%`, icon: "📈" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-4">
            <div className="text-2xl mb-1">{s.icon}</div>
            <div className="text-2xl font-bold text-foreground">{s.value}</div>
            <div className="text-sm text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Loading sessions...</div>
      ) : sessions.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-lg font-medium">No guest sessions yet</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                {["Guest ID", "Class", "Subject", "Score", "Status", "Date"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.map((s, i) => (
                <tr key={s.id} className={`border-t border-border ${i % 2 === 0 ? "" : "bg-muted/20"} hover:bg-muted/40 transition-colors`}>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{s.guestId.slice(0, 12)}…</td>
                  <td className="px-4 py-3 text-foreground">Class {s.class}</td>
                  <td className="px-4 py-3 text-foreground">{s.subject}</td>
                  <td className="px-4 py-3 font-semibold text-foreground">{s.score}/10</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${s.converted ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                      {s.converted ? "Converted" : "Guest"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(s.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
