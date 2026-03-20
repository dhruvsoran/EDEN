const BASE = `${import.meta.env.BASE_URL}`.replace(/\/$/, "");
const API_BASE = BASE.replace("/admin", "") + "/api";

export function getAdminPhone(): string | null {
  return sessionStorage.getItem("admin_phone");
}

export function setAdminPhone(phone: string) {
  sessionStorage.setItem("admin_phone", phone);
}

export function clearAdminPhone() {
  sessionStorage.removeItem("admin_phone");
}

async function apiFetch(path: string, options?: RequestInit) {
  const phone = getAdminPhone();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-admin-phone": phone ?? "",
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
  login: (phone: string) =>
    apiFetch("/admin/login", { method: "POST", body: JSON.stringify({ phone }) }),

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
};
