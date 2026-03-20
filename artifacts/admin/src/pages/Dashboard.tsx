import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

function StatCard({ label, value, icon, color }: { label: string; value: any; icon: string; color: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-2xl">{icon}</span>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>{label}</span>
      </div>
      <p className="text-3xl font-bold text-foreground">{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useQuery({ queryKey: ["admin-stats"], queryFn: api.stats });

  if (isLoading) return (
    <div className="p-8 flex items-center justify-center min-h-screen">
      <div className="text-center">
        <p className="text-4xl mb-2">⏳</p>
        <p className="text-muted-foreground">Loading dashboard...</p>
      </div>
    </div>
  );

  if (!stats) return null;

  const typeLabels: Record<string, string> = {
    doubt: "💬 Chat", note: "📝 Notes", exam: "📄 Exam", plan: "📅 Planner", revision: "🔄 Revision"
  };

  return (
    <div className="p-6 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Overview of Eden AI platform activity</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 mb-6 lg:grid-cols-4">
        <StatCard label="Students" value={stats.totalStudents} icon="👥" color="bg-primary/10 text-primary" />
        <StatCard label="AI Calls" value={stats.totalAiLogs} icon="🤖" color="bg-purple-100 text-purple-700" />
        <StatCard label="Notes" value={stats.totalNotes} icon="📝" color="bg-yellow-100 text-yellow-700" />
        <StatCard label="Sessions" value={stats.totalDoubts} icon="💬" color="bg-blue-100 text-blue-700" />
      </div>

      {/* This week */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-sm text-muted-foreground mb-1">New students this week</p>
          <p className="text-2xl font-bold text-foreground">{stats.newStudentsThisWeek}</p>
          <p className="text-xs text-muted-foreground mt-1">Last 7 days</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-sm text-muted-foreground mb-1">AI calls this week</p>
          <p className="text-2xl font-bold text-foreground">{stats.aiCallsThisWeek}</p>
          <p className="text-xs text-muted-foreground mt-1">Last 7 days</p>
        </div>
      </div>

      {/* Class distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold text-foreground mb-4">Students by Class</h3>
          <div className="space-y-3">
            {stats.classDist?.map((c: any) => (
              <div key={c.class}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-foreground">Class {c.class}</span>
                  <span className="font-semibold text-foreground">{c.count}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${Math.min(100, (c.count / Math.max(stats.totalStudents, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold text-foreground mb-4">Students by Board</h3>
          <div className="space-y-3">
            {stats.boardDist?.map((b: any) => (
              <div key={b.board} className="flex items-center justify-between">
                <span className="text-sm text-foreground">{b.board}</span>
                <span className="text-sm font-bold bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">{b.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold text-foreground mb-4">AI Feature Usage</h3>
          <div className="space-y-3">
            {stats.logTypeDist?.map((t: any) => (
              <div key={t.type}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-foreground">{typeLabels[t.type] ?? t.type}</span>
                  <span className="font-semibold text-foreground">{t.count}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full"
                    style={{ width: `${Math.min(100, (t.count / Math.max(stats.totalAiLogs, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            {(!stats.logTypeDist || stats.logTypeDist.length === 0) && (
              <p className="text-sm text-muted-foreground">No AI activity yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
