import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, getAdminToken } from "@/lib/api";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";

const EXAM_SUBJECTS: Record<string, string[]> = {
  "CBSE-12": ["Physics", "Chemistry", "Mathematics", "Biology", "English", "Accountancy", "Economics", "Business Studies", "Computer Science"],
  "JEE-Mains": ["Physics", "Chemistry", "Mathematics"],
  "JEE-Advanced": ["Physics", "Chemistry", "Mathematics"],
  "NEET": ["Physics", "Chemistry", "Biology"],
};

const EXAM_LABELS: Record<string, string> = {
  "CBSE-12": "CBSE Class 12 Board",
  "JEE-Mains": "JEE Mains",
  "JEE-Advanced": "JEE Advanced",
  "NEET": "NEET UG",
};

const SUBJECT_COLORS: Record<string, string> = {
  Physics: "#6366f1",
  Chemistry: "#f59e0b",
  Mathematics: "#10b981",
  Biology: "#ec4899",
  English: "#3b82f6",
  Accountancy: "#8b5cf6",
  Economics: "#14b8a6",
  "Business Studies": "#f97316",
  "Computer Science": "#06b6d4",
};

interface AgentStatus {
  name: string;
  label: string;
  status: "idle" | "running" | "done" | "error";
  output?: string;
}

interface PredictedPaper {
  id: number;
  title: string;
  subject: string;
  examType: string;
  predictedForYear: number;
  totalMarks: number;
  accuracyScore?: number;
  backtestReasoning?: string;
  isPredicted: boolean;
  uploadedAt: string;
  sections?: any[];
  weightageProfile?: Record<string, number>;
}

const ACCURACY_BADGE = (score?: number) => {
  if (score == null) return null;
  if (score >= 70) return { bg: "bg-green-100 text-green-700", label: `${score}% ✓` };
  if (score >= 50) return { bg: "bg-yellow-100 text-yellow-700", label: `${score}%` };
  return { bg: "bg-red-100 text-red-700", label: `${score}%` };
};

const currentYear = new Date().getFullYear();

const INITIAL_AGENTS: AgentStatus[] = [
  { name: "frequency", label: "Frequency Analyzer", status: "idle" },
  { name: "difficulty", label: "Difficulty Distributor", status: "idle" },
  { name: "trend", label: "Trend Detector", status: "idle" },
  { name: "generator", label: "Paper Generator", status: "idle" },
];

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  paperMap: Record<string, PredictedPaper>;
}

function BacktestTooltip({ active, payload, label, paperMap }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-4 max-w-xs">
      <p className="text-xs font-semibold text-muted-foreground mb-2">Year: {label}</p>
      {payload.map((entry: any) => {
        const key = `${entry.name}__${label}`;
        const paper = paperMap[key];
        return (
          <div key={entry.name} className="mb-3 last:mb-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: entry.fill }} />
              <span className="text-sm font-semibold text-foreground">{entry.name}</span>
              <span
                className={`ml-auto text-xs font-bold px-1.5 py-0.5 rounded ${
                  entry.value >= 70
                    ? "bg-green-100 text-green-700"
                    : entry.value >= 50
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {entry.value}/100
              </span>
            </div>
            {paper && (
              <>
                <p className="text-xs text-muted-foreground truncate mb-1">{paper.title}</p>
                {paper.backtestReasoning && (
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3 italic">
                    "{paper.backtestReasoning}"
                  </p>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function PredictionLab() {
  const qc = useQueryClient();
  const [examType, setExamType] = useState("CBSE-12");
  const [subject, setSubject] = useState("Physics");
  const [targetYear, setTargetYear] = useState(currentYear + 1);
  const [agents, setAgents] = useState<AgentStatus[]>(INITIAL_AGENTS);
  const [streaming, setStreaming] = useState(false);
  const [generatedPaper, setGeneratedPaper] = useState<PredictedPaper | null>(null);
  const [runningBacktest, setRunningBacktest] = useState<number | null>(null);
  const [backtestResult, setBacktestResult] = useState<{ id: number; score: number; reasoning: string } | null>(null);
  const [historyExamType, setHistoryExamType] = useState("CBSE-12");
  const subjects = EXAM_SUBJECTS[examType] ?? [];

  useEffect(() => {
    const subs = EXAM_SUBJECTS[examType] ?? [];
    if (!subs.includes(subject)) setSubject(subs[0] ?? "");
  }, [examType]);

  const { data: predictedPapers = [], refetch: refetchPapers } = useQuery<PredictedPaper[]>({
    queryKey: ["predicted-papers", examType],
    queryFn: () => api.get(`/admin/papers?examType=${examType}&isPredicted=true`),
    select: (data: any[]) => data.filter((p: any) => p.isPredicted && p.examType === examType),
  });

  const { data: allPredictedPapers = [] } = useQuery<PredictedPaper[]>({
    queryKey: ["predicted-papers-all"],
    queryFn: () => api.get(`/admin/papers`),
    select: (data: any[]) => data.filter((p: any) => p.isPredicted),
  });

  const historyPapers = allPredictedPapers.filter(
    (p) => p.examType === historyExamType && p.accuracyScore != null
  );

  const historySubjects = EXAM_SUBJECTS[historyExamType] ?? [];

  const paperMap: Record<string, PredictedPaper> = {};
  for (const p of historyPapers) {
    paperMap[`${p.subject}__${p.predictedForYear}`] = p;
  }

  const years = Array.from(new Set(historyPapers.map((p) => p.predictedForYear))).sort();
  const chartData = years.map((year) => {
    const row: Record<string, any> = { year };
    for (const sub of historySubjects) {
      const paper = historyPapers.find((p) => p.subject === sub && p.predictedForYear === year);
      if (paper?.accuracyScore != null) {
        row[sub] = paper.accuracyScore;
      }
    }
    return row;
  });

  const activeSubjectsInHistory = historySubjects.filter((sub) =>
    historyPapers.some((p) => p.subject === sub)
  );

  function setAgent(name: string, update: Partial<AgentStatus>) {
    setAgents(prev => prev.map(a => a.name === name ? { ...a, ...update } : a));
  }

  async function startGeneration() {
    if (streaming) return;
    setGeneratedPaper(null);
    setBacktestResult(null);
    setAgents(INITIAL_AGENTS);
    setStreaming(true);

    const token = getAdminToken() ?? "";
    const apiBase = `${import.meta.env.BASE_URL}`.replace(/\/$/, "").replace("/admin", "") + "/api";

    try {
      const response = await fetch(`${apiBase}/admin/papers/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ examType, subject, targetYear }),
      });

      if (!response.ok || !response.body) {
        const err = await response.json().catch(() => ({}));
        throw new Error((err as any).error ?? `HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === "agent_start") {
              setAgent(data.agent, { status: "running" });
            } else if (data.type === "agent_done") {
              setAgent(data.agent, { status: "done", output: data.summary });
            } else if (data.type === "agent_error") {
              setAgent(data.agent, { status: "error", output: data.error });
            } else if (data.type === "complete") {
              setGeneratedPaper(data.paper);
              refetchPapers();
              qc.invalidateQueries({ queryKey: ["predicted-papers-all"] });
            } else if (data.type === "error") {
              console.error("[predict]", data.message);
            }
          } catch {}
        }
      }
    } catch (err: any) {
      console.error("[prediction]", err);
    } finally {
      setStreaming(false);
    }
  }

  async function runBacktest(paperId: number) {
    setRunningBacktest(paperId);
    setBacktestResult(null);
    try {
      const result = await api.post(`/admin/papers/${paperId}/backtest`, {});
      setBacktestResult({ id: paperId, score: result.score, reasoning: result.reasoning });
      refetchPapers();
      qc.invalidateQueries({ queryKey: ["admin-papers"] });
      qc.invalidateQueries({ queryKey: ["predicted-papers-all"] });
    } catch (err: any) {
      alert(`Backtest failed: ${err.message}`);
    } finally {
      setRunningBacktest(null);
    }
  }

  const topChapters = generatedPaper?.weightageProfile
    ? Object.entries(generatedPaper.weightageProfile).sort((a, b) => b[1] - a[1]).slice(0, 5)
    : [];

  const totalQuestions = generatedPaper?.sections
    ? (generatedPaper.sections as any[]).reduce((acc, s) => acc + (s.questions?.length ?? 0), 0)
    : 0;

  const avgScore =
    historyPapers.length > 0
      ? Math.round(historyPapers.reduce((a, p) => a + (p.accuracyScore ?? 0), 0) / historyPapers.length)
      : null;

  return (
    <div className="p-6 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <span>✦</span> Prediction Lab
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          AI-powered multi-agent exam paper prediction engine for JEE, NEET & CBSE
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Generation form */}
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-4 text-foreground">Generate Prediction</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Exam Type</label>
                <select
                  value={examType}
                  onChange={e => setExamType(e.target.value)}
                  disabled={streaming}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground disabled:opacity-50"
                >
                  {Object.entries(EXAM_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Subject</label>
                <select
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  disabled={streaming}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground disabled:opacity-50"
                >
                  {subjects.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Target Year</label>
                <select
                  value={targetYear}
                  onChange={e => setTargetYear(parseInt(e.target.value))}
                  disabled={streaming}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground disabled:opacity-50"
                >
                  {[currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={startGeneration}
                disabled={streaming}
                className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {streaming ? (
                  <>
                    <span className="inline-block w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    Generating...
                  </>
                ) : "✦ Generate Prediction"}
              </button>
            </div>
          </div>

          {/* Agent progress panel */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Agent Pipeline</h2>
            <div className="space-y-2">
              {agents.map((agent) => (
                <div key={agent.name} className="flex items-start gap-3 py-2">
                  <div className="mt-0.5 flex-shrink-0 w-5 h-5 flex items-center justify-center">
                    {agent.status === "idle" && <span className="w-4 h-4 rounded-full border-2 border-border block" />}
                    {agent.status === "running" && <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin block" />}
                    {agent.status === "done" && <span className="text-green-600 font-bold">✓</span>}
                    {agent.status === "error" && <span className="text-red-500">✗</span>}
                  </div>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${agent.status === "done" ? "text-green-700" : agent.status === "running" ? "text-primary" : "text-foreground"}`}>
                      {agent.label}
                    </p>
                    {agent.output && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{agent.output}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Generated paper summary */}
          {generatedPaper && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-6">
              <h2 className="text-sm font-semibold text-green-800 uppercase tracking-wide mb-3">✦ Prediction Generated</h2>
              <p className="text-base font-semibold text-green-900 mb-1">{generatedPaper.title}</p>
              <p className="text-sm text-green-700 mb-3">
                {totalQuestions} questions · {generatedPaper.totalMarks} marks
              </p>
              {generatedPaper.sections && (
                <div className="mb-3">
                  <p className="text-xs font-semibold text-green-700 mb-1">Sections</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(generatedPaper.sections as any[]).map((s: any, i: number) => (
                      <span key={i} className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded">
                        {s.name}: {s.questions?.length ?? 0}q
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {topChapters.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-green-700 mb-1">Top Weighted Chapters</p>
                  <div className="space-y-1">
                    {topChapters.map(([ch, pct]) => (
                      <div key={ch} className="flex items-center gap-2">
                        <div className="flex-1 bg-green-200 rounded-full h-1.5">
                          <div className="bg-green-600 h-1.5 rounded-full" style={{ width: `${Math.min(pct, 100)}%` }} />
                        </div>
                        <span className="text-xs text-green-800 w-32 truncate">{ch}</span>
                        <span className="text-xs font-medium text-green-700">{pct.toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Predicted papers list */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-4 text-foreground">
              Predicted Papers — {EXAM_LABELS[examType]}
            </h2>

            {predictedPapers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p className="text-3xl mb-2">✦</p>
                <p className="text-sm">No predicted papers yet for {EXAM_LABELS[examType]}</p>
                <p className="text-xs mt-1">Generate your first prediction using the form.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {predictedPapers.map(paper => {
                  const badge = ACCURACY_BADGE(paper.accuracyScore);
                  return (
                    <div key={paper.id} className="border border-border rounded-lg p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-foreground">{paper.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {paper.subject} · {paper.predictedForYear} · {paper.totalMarks} marks
                          </p>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                          <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-medium">✦ Predicted</span>
                          {badge && (
                            <span className={`text-xs px-2 py-0.5 rounded font-semibold ${badge.bg}`}>
                              {badge.label}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => runBacktest(paper.id)}
                          disabled={runningBacktest === paper.id}
                          className="text-xs bg-primary/10 text-primary px-3 py-1.5 rounded-md font-medium hover:bg-primary/20 transition-colors disabled:opacity-50 flex items-center gap-1"
                        >
                          {runningBacktest === paper.id ? (
                            <>
                              <span className="inline-block w-3 h-3 border border-primary border-t-transparent rounded-full animate-spin" />
                              Backtesting...
                            </>
                          ) : "Run Backtest"}
                        </button>
                      </div>
                      {backtestResult?.id === paper.id && (
                        <div className="mt-3 bg-muted/40 rounded-lg p-3">
                          <p className="text-xs font-semibold text-foreground mb-1">
                            Backtest Score: <span className={backtestResult.score >= 70 ? "text-green-600" : backtestResult.score >= 50 ? "text-yellow-600" : "text-red-600"}>{backtestResult.score}/100</span>
                          </p>
                          <p className="text-xs text-muted-foreground leading-relaxed">{backtestResult.reasoning}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Backtest History ────────────────────────────────────────────────── */}
      <div className="mt-8 bg-card border border-border rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Backtest History</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Accuracy trends across subjects and years — hover a bar to see paper details and Gemini's reasoning
            </p>
          </div>
          <div className="flex items-center gap-3">
            {avgScore != null && (
              <span className={`text-sm font-semibold px-3 py-1 rounded-lg ${
                avgScore >= 70 ? "bg-green-100 text-green-700" : avgScore >= 50 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"
              }`}>
                Avg {avgScore}/100
              </span>
            )}
            <select
              value={historyExamType}
              onChange={e => setHistoryExamType(e.target.value)}
              className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground"
            >
              {Object.entries(EXAM_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {historyPapers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <span className="text-4xl mb-3">📊</span>
            <p className="text-sm font-medium">No backtest scores yet for {EXAM_LABELS[historyExamType]}</p>
            <p className="text-xs mt-1">Generate predictions and run backtests to see accuracy trends appear here.</p>
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {activeSubjectsInHistory.slice(0, 4).map((sub) => {
                const subPapers = historyPapers.filter(p => p.subject === sub);
                const subAvg = subPapers.length > 0
                  ? Math.round(subPapers.reduce((a, p) => a + (p.accuracyScore ?? 0), 0) / subPapers.length)
                  : null;
                const color = SUBJECT_COLORS[sub] ?? "#6366f1";
                return (
                  <div key={sub} className="border border-border rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                      <span className="text-xs font-medium text-foreground truncate">{sub}</span>
                    </div>
                    {subAvg != null ? (
                      <p className={`text-xl font-bold ${subAvg >= 70 ? "text-green-600" : subAvg >= 50 ? "text-yellow-600" : "text-red-600"}`}>
                        {subAvg}<span className="text-xs font-normal text-muted-foreground">/100</span>
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">No data</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-0.5">{subPapers.length} backtest{subPapers.length !== 1 ? "s" : ""}</p>
                  </div>
                );
              })}
            </div>

            {/* Bar chart */}
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                barGap={4}
                barCategoryGap="28%"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                  width={42}
                />
                <ReferenceLine y={70} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: "Good (70)", position: "insideTopRight", fontSize: 10, fill: "#10b981" }} />
                <ReferenceLine y={50} stroke="#f59e0b" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: "Fair (50)", position: "insideTopRight", fontSize: 10, fill: "#f59e0b" }} />
                <Tooltip
                  content={<BacktestTooltip paperMap={paperMap} />}
                  cursor={{ fill: "hsl(var(--muted))", radius: 4 }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                  iconType="circle"
                  iconSize={8}
                />
                {activeSubjectsInHistory.map((sub) => (
                  <Bar
                    key={sub}
                    dataKey={sub}
                    name={sub}
                    fill={SUBJECT_COLORS[sub] ?? "#6366f1"}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                  >
                    {chartData.map((entry, idx) => {
                      const val = entry[sub];
                      const color =
                        val == null
                          ? "transparent"
                          : val >= 70
                          ? "#10b981"
                          : val >= 50
                          ? "#f59e0b"
                          : "#ef4444";
                      return <Cell key={idx} fill={color} opacity={0.85} />;
                    })}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>

            <p className="text-xs text-muted-foreground text-center mt-2">
              Green ≥ 70% · Yellow 50–69% · Red &lt; 50%
            </p>
          </>
        )}
      </div>
    </div>
  );
}
