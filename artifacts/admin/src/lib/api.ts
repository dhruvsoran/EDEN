const BASE = `${import.meta.env.BASE_URL}`.replace(/\/$/, "");
const API_BASE = BASE.replace("/admin", "") + "/api";

export function getAdminToken(): string | null {
  return sessionStorage.getItem("admin_token");
}

export function setAdminToken(token: string) {
  sessionStorage.setItem("admin_token", token);
}

export function clearAdminToken() {
  sessionStorage.removeItem("admin_token");
}

// Legacy — kept for PredictionLab.tsx which passes phone directly; will migrate to token
export function getAdminPhone(): string | null {
  return sessionStorage.getItem("admin_phone");
}

export function setAdminPhone(phone: string) {
  sessionStorage.setItem("admin_phone", phone);
}

async function apiFetch(path: string, options?: RequestInit) {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  get: (path: string) => apiFetch(path),
  put: (path: string, body: any) => apiFetch(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: (path: string, body: any) => apiFetch(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (path: string) => apiFetch(path, { method: "DELETE" }),
  post: (path: string, body: any) => apiFetch(path, { method: "POST", body: JSON.stringify(body) }),

  upgradePlan: (id: number) =>
    apiFetch(`/admin/students/${id}/plan`, { method: "PATCH", body: JSON.stringify({ plan: "paid" }) }),
  downgradePlan: (id: number) =>
    apiFetch(`/admin/students/${id}/plan`, { method: "PATCH", body: JSON.stringify({ plan: "free" }) }),

  login: (name: string, password: string) =>
    apiFetch("/admin/login", { method: "POST", body: JSON.stringify({ name, password }) }),

  stats: () => apiFetch("/admin/stats"),
  students: () => apiFetch("/admin/students"),
  student: (id: number) => apiFetch(`/admin/students/${id}`),
  deleteStudent: (id: number) =>
    apiFetch(`/admin/students/${id}`, { method: "DELETE" }),

  aiLogs: (params?: { type?: string; studentId?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.type) q.set("type", params.type);
    if (params?.studentId) q.set("studentId", String(params.studentId));
    if (params?.limit) q.set("limit", String(params.limit));
    return apiFetch(`/admin/ai-logs?${q}`);
  },

  weeklyReport: () =>
    apiFetch("/weekly-report/send-all", { method: "POST" }),
};
