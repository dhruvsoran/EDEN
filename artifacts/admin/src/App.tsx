import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { getAdminPhone, clearAdminPhone } from "@/lib/api";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Students from "@/pages/Students";
import StudentDetail from "@/pages/StudentDetail";
import AiLogs from "@/pages/AiLogs";
import Papers from "@/pages/Papers";
import GuestSessions from "@/pages/GuestSessions";
import ChatbotConfig from "@/pages/ChatbotConfig";
import ExamAttempts from "@/pages/ExamAttempts";
import PredictionLab from "@/pages/PredictionLab";
import Blogs from "@/pages/Blogs";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30000 } } });

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const NAV = [
  { path: "/", label: "Dashboard", icon: "📊" },
  { path: "/students", label: "Students", icon: "👥" },
  { path: "/papers", label: "Papers", icon: "📄" },
  { path: "/blogs", label: "Blogs", icon: "📝" },
  { path: "/prediction-lab", label: "Prediction Lab", icon: "✦" },
  { path: "/exam-attempts", label: "Exam Attempts", icon: "✍️" },
  { path: "/guest-sessions", label: "Guest Sessions", icon: "🔍" },
  { path: "/ai-logs", label: "AI Logs", icon: "🤖" },
  { path: "/chatbot-config", label: "Chatbot Config", icon: "⚙️" },
];

function Sidebar({ onLogout }: { onLogout: () => void }) {
  const [loc] = useLocation();
  return (
    <aside className="w-60 min-h-screen bg-card border-r border-border flex flex-col">
      <div className="p-5 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <span className="text-primary-foreground text-base font-bold">E</span>
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">Eden Admin</p>
            <p className="text-xs text-muted-foreground">Control Panel</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV.map(n => (
          <a key={n.path} href={`${BASE}${n.path === "/" ? "" : n.path}`}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              (n.path === "/" ? loc === "/" : loc.startsWith(n.path))
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}>
            <span>{n.icon}</span>
            {n.label}
          </a>
        ))}
      </nav>
      <div className="p-3 border-t border-border">
        <button onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors">
          <span>🚪</span> Logout
        </button>
      </div>
    </aside>
  );
}

function AdminApp() {
  const [authed, setAuthed] = useState(!!getAdminPhone());

  function handleLogin() { setAuthed(true); }
  function handleLogout() { clearAdminPhone(); queryClient.clear(); setAuthed(false); }

  if (!authed) return <Login onLogin={handleLogin} />;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar onLogout={handleLogout} />
      <main className="flex-1 min-w-0 overflow-auto">
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/students" component={Students} />
          <Route path="/students/:id" component={StudentDetail} />
          <Route path="/papers" component={Papers} />
          <Route path="/blogs" component={Blogs} />
          <Route path="/prediction-lab" component={PredictionLab} />
          <Route path="/exam-attempts" component={ExamAttempts} />
          <Route path="/guest-sessions" component={GuestSessions} />
          <Route path="/ai-logs" component={AiLogs} />
          <Route path="/chatbot-config" component={ChatbotConfig} />
          <Route>
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground">Page not found</p>
            </div>
          </Route>
        </Switch>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={BASE}>
        <AdminApp />
      </WouterRouter>
    </QueryClientProvider>
  );
}
