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
  isLoading: boolean;
  login: (identifier: string, password: string, isEmail?: boolean) => Promise<void>;
  signup: (data: { fullName: string; email: string; class: string; board: string; schoolName: string; parentWhatsapp: string; password: string }) => Promise<void>;
  logout: () => void;
  refreshStudent: () => Promise<void>;
};

const StudentContext = createContext<StudentContextType | null>(null);

export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStudent();
  }, []);

  // ✅ Auto-refresh plan when app comes to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        refreshStudentSilent();
      }
    });
    return () => subscription.remove();
  }, [student]);

  // ✅ Also refresh every 2 minutes while app is open
  useEffect(() => {
    if (!student) return;
    const interval = setInterval(() => {
      refreshStudentSilent();
    }, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [student?.id]);

  async function loadStudent() {
    try {
      const stored = await AsyncStorage.getItem("@eden_student");
      if (stored) {
        const parsed = JSON.parse(stored);
        setStudent({ plan: "free", planActivatedAt: null, ...parsed });
        // ✅ Also fetch fresh data from server immediately on load
        fetchFreshStudent(parsed.id);
      }
    } catch {}
    setIsLoading(false);
  }

  // Silent refresh — updates plan without showing loading state
  async function refreshStudentSilent() {
    if (!student) return;
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}`);
      if (res.ok) {
        const s = await res.json();
        const updated: Student = { plan: "free", planActivatedAt: null, ...s };
        // Only update if plan actually changed to avoid unnecessary re-renders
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
    const s = await res.json();
    const student: Student = { plan: "free", planActivatedAt: null, email: null, ...s };
    setStudent(student);
    await AsyncStorage.setItem("@eden_student", JSON.stringify(student));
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
    const s = await res.json();
    const student: Student = { plan: "free", planActivatedAt: null, ...s };
    setStudent(student);
    await AsyncStorage.setItem("@eden_student", JSON.stringify(student));
  }

  function logout() {
    setStudent(null);
    AsyncStorage.removeItem("@eden_student");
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

  return (
    <StudentContext.Provider value={{ student, isLoading, login, signup, logout, refreshStudent }}>
      {children}
    </StudentContext.Provider>
  );
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent must be used within StudentProvider");
  return ctx;
}