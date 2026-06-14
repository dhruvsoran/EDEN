import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { getApiUrl } from "@/lib/query-client";

export type Student = {
  id: number;
  fullName: string;
  email: string | null;
  class: string;
  board: string;
  schoolName: string;
  parentWhatsapp: string;
  edenScore: number;
  plan: "free" | "paid";
  planActivatedAt: string | null;
  createdAt: string;
};

type StudentContextType = {
  student: Student | null;
  token: string | null;
  isLoading: boolean;
  login: (identifier: string, password: string, isEmail?: boolean) => Promise<void>;
  signup: (data: { fullName: string; email: string; class: string; board: string; schoolName: string; parentWhatsapp: string; password: string }) => Promise<void>;
  logout: () => void;
  refreshStudent: () => Promise<void>;
  authHeaders: Record<string, string>;
  authFetch: (input: RequestInfo, init?: RequestInit) => Promise<Response>;
};

const StudentContext = createContext<StudentContextType | null>(null);

export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStudent();
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        refreshStudentSilent();
      }
    });
    return () => subscription.remove();
  }, [student]);

  useEffect(() => {
    if (!student) return;
    const interval = setInterval(() => {
      refreshStudentSilent();
    }, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [student?.id]);

  async function loadStudent() {
    try {
      const [stored, storedToken] = await Promise.all([
        AsyncStorage.getItem("@eden_student"),
        AsyncStorage.getItem("@eden_token"),
      ]);
      if (stored) {
        const parsed = JSON.parse(stored);
        setStudent({ plan: "free", planActivatedAt: null, ...parsed });
        if (storedToken) setToken(storedToken);
        fetchFreshStudent(parsed.id);
      }
    } catch {}
    setIsLoading(false);
  }

  async function refreshStudentSilent() {
    if (!student) return;
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}`);
      if (res.ok) {
        const s = await res.json();
        const updated: Student = { plan: "free", planActivatedAt: null, ...s };
        if (updated.plan !== student.plan || updated.edenScore !== student.edenScore) {
          setStudent(updated);
          await AsyncStorage.setItem("@eden_student", JSON.stringify(updated));
        }
      }
    } catch {}
  }

  async function fetchFreshStudent(id: number) {
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${id}`);
      if (res.ok) {
        const s = await res.json();
        const updated: Student = { plan: "free", planActivatedAt: null, ...s };
        setStudent(updated);
        await AsyncStorage.setItem("@eden_student", JSON.stringify(updated));
      }
    } catch {}
    setIsLoading(false);
  }

  async function login(identifier: string, password: string, isEmail = true) {
    const base = getApiUrl();
    const body = isEmail
      ? { email: identifier, password }
      : { fullName: identifier, password };
    const res = await fetch(`${base}api/eden/students/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Invalid credentials");
    }
    const data = await res.json();
    const { token: newToken, ...studentData } = data;
    const s: Student = { plan: "free", planActivatedAt: null, email: null, ...studentData };
    setStudent(s);
    setToken(newToken ?? null);
    await AsyncStorage.setItem("@eden_student", JSON.stringify(s));
    if (newToken) await AsyncStorage.setItem("@eden_token", newToken);
  }

  async function signup(data: {
    fullName: string;
    email: string;
    class: string;
    board: string;
    schoolName: string;
    parentWhatsapp: string;
    password: string;
  }) {
    const base = getApiUrl();
    const res = await fetch(`${base}api/eden/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Signup failed");
    }
    const responseData = await res.json();
    const { token: newToken, ...studentData } = responseData;
    const s: Student = { plan: "free", planActivatedAt: null, ...studentData };
    setStudent(s);
    setToken(newToken ?? null);
    await AsyncStorage.setItem("@eden_student", JSON.stringify(s));
    if (newToken) await AsyncStorage.setItem("@eden_token", newToken);
  }

  function logout() {
    setStudent(null);
    setToken(null);
    AsyncStorage.removeItem("@eden_student");
    AsyncStorage.removeItem("@eden_token");
  }

  async function refreshStudent() {
    if (!student) return;
    const base = getApiUrl();
    const res = await fetch(`${base}api/eden/students/${student.id}`);
    if (res.ok) {
      const s = await res.json();
      const updated: Student = { plan: "free", planActivatedAt: null, ...s };
      setStudent(updated);
      await AsyncStorage.setItem("@eden_student", JSON.stringify(updated));
    }
  }

  const authHeaders: Record<string, string> = token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };

  function authFetch(input: RequestInfo, init?: RequestInit): Promise<Response> {
    return fetch(input, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  }

  return (
    <StudentContext.Provider value={{ student, token, isLoading, login, signup, logout, refreshStudent, authHeaders, authFetch }}>
      {children}
    </StudentContext.Provider>
  );
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent must be used within StudentProvider");
  return ctx;
}
