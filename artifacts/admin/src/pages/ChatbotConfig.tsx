import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface Config {
  id: number;
  configKey: string;
  configValue: string;
  description: string;
}

const CONFIG_LABELS: Record<string, { label: string; desc: string; multiline: boolean }> = {
  strategy_master_prompt: {
    label: "Strategy Chat Master Prompt",
    desc: "The system prompt used for the Strategy tab AI. Controls how Eden behaves when helping students with study planning.",
    multiline: true,
  },
};

const DEFAULT_STRATEGY_PROMPT = `You are Eden, a warm and encouraging study strategist for Indian Class 10/11/12 students.
Ask one clear question at a time to understand the student's exam situation, then generate a detailed day-wise study plan.
Focus on CBSE/board exam preparation. Be specific, practical, and motivating.
After collecting information about their exam, timeline, hours available, weak subjects, and study preferences, 
generate a concrete day-wise study plan prioritizing weak subjects and high-weightage topics.`;

export default function ChatbotConfig() {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});

  const { data: configs = [], isLoading } = useQuery<Config[]>({
    queryKey: ["chatbot-config"],
    queryFn: () => api.get("/admin/chatbot-config"),
  });

  useEffect(() => {
    const init: Record<string, string> = {};
    for (const c of configs) init[c.configKey] = c.configValue;
    setValues(init);
  }, [configs]);

  const saveMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      api.put(`/admin/chatbot-config/${key}`, { value }),
    onSuccess: (_, { key }) => {
      qc.invalidateQueries({ queryKey: ["chatbot-config"] });
      setSaved(prev => ({ ...prev, [key]: true }));
      setTimeout(() => setSaved(prev => ({ ...prev, [key]: false })), 2000);
    },
  });

  const allKeys = Array.from(new Set([...Object.keys(CONFIG_LABELS), ...configs.map(c => c.configKey)]));

  if (isLoading) return <div className="p-6 text-muted-foreground text-sm">Loading configuration...</div>;

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Chatbot Configuration</h1>
        <p className="text-muted-foreground text-sm mt-1">Configure AI prompts and behaviour for the Eden app</p>
      </div>

      <div className="space-y-6">
        {allKeys.map(key => {
          const meta = CONFIG_LABELS[key];
          const currentValue = values[key] ?? DEFAULT_STRATEGY_PROMPT;
          const existingConfig = configs.find(c => c.configKey === key);

          return (
            <div key={key} className="bg-card border border-border rounded-xl p-6">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-foreground">{meta?.label ?? key}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{meta?.desc ?? existingConfig?.description ?? ""}</p>
                </div>
                <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-1 rounded">{key}</span>
              </div>
              <div className="mt-4">
                {meta?.multiline ? (
                  <textarea
                    value={currentValue}
                    onChange={e => setValues(prev => ({ ...prev, [key]: e.target.value }))}
                    rows={10}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground resize-y font-mono"
                    placeholder={DEFAULT_STRATEGY_PROMPT}
                  />
                ) : (
                  <input
                    value={currentValue}
                    onChange={e => setValues(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground"
                  />
                )}
                <div className="flex items-center justify-between mt-3">
                  <button
                    onClick={() => setValues(prev => ({ ...prev, [key]: DEFAULT_STRATEGY_PROMPT }))}
                    className="text-xs text-muted-foreground hover:text-foreground underline"
                  >
                    Reset to default
                  </button>
                  <button
                    onClick={() => saveMutation.mutate({ key, value: currentValue })}
                    disabled={saveMutation.isPending}
                    className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {saved[key] ? "✓ Saved!" : saveMutation.isPending ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
