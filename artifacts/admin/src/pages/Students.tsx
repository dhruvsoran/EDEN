import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation } from "wouter";
import { api } from "@/lib/api";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function BoardBadge({ board }: { board: string }) {
  const colors: Record<string, string> = {
    CBSE: "bg-blue-100 text-blue-700",
    ICSE: "bg-purple-100 text-purple-700",
    "State Board": "bg-orange-100 text-orange-700",
  };
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${colors[board] ?? "bg-muted text-muted-foreground"}`}>{board}</span>
  );
}

export default function Students() {
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const { data: students = [], isLoading } = useQuery({ queryKey: ["admin-students"], queryFn: api.students });

  const filtered = students.filter((s: any) => {
    const matchSearch = !search || s.fullName.toLowerCase().includes(search.toLowerCase()) || s.schoolName.toLowerCase().includes(search.toLowerCase());
    const matchClass = classFilter === "all" || s.class === classFilter;
    return matchSearch && matchClass;
  });

  async function handleDelete(id: number) {
    setDeletingId(id);
    try {
      await api.deleteStudent(id);
      qc.invalidateQueries({ queryKey: ["admin-students"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
      setConfirmDelete(null);
    } catch (e: any) {
      alert("Failed to delete: " + e.message);
    }
    setDeletingId(null);
  }

  return (
    <div className="p-6 max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Students</h1>
          <p className="text-sm text-muted-foreground mt-1">{students.length} total registered students</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5 flex-wrap">
        <input
          type="search"
          placeholder="Search by name or school..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-48 h-9 px-3 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <select
          value={classFilter}
          onChange={e => setClassFilter(e.target.value)}
          className="h-9 px-3 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Classes</option>
          {["6","7","8","9","10","11","12"].map(c => <option key={c} value={c}>Class {c}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">Loading students...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">No students found</div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Student</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Class</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Board</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground hidden lg:table-cell">School</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">WhatsApp</th>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground">Score</th>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground">AI Uses</th>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s: any) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-primary font-bold text-sm">{s.fullName[0]?.toUpperCase()}</span>
                      </div>
                      <div>
                        <button
                          className="font-medium text-foreground hover:text-primary transition-colors"
                          onClick={() => navigate(`/students/${s.id}`)}
                        >
                          {s.fullName}
                        </button>
                        <p className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleDateString("en-IN")}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${(s.class === "10" || s.class === "12") ? "bg-red-100 text-red-700" : "bg-muted text-muted-foreground"}`}>
                      Class {s.class}{(s.class === "10" || s.class === "12") ? " 🎯" : ""}
                    </span>
                  </td>
                  <td className="px-4 py-3"><BoardBadge board={s.board} /></td>
                  <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell text-xs">{s.schoolName}</td>
                  <td className="px-4 py-3 text-muted-foreground hidden md:table-cell text-xs">{s.parentWhatsapp}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="font-bold text-primary">{s.edenScore}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-xs bg-purple-100 text-purple-700 font-semibold px-2 py-0.5 rounded-full">{s.aiInteractions}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => navigate(`/students/${s.id}`)}
                        className="text-xs px-2 py-1 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-medium"
                      >
                        View
                      </button>
                      {confirmDelete === s.id ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleDelete(s.id)}
                            disabled={deletingId === s.id}
                            className="text-xs px-2 py-1 rounded-md bg-destructive text-destructive-foreground hover:opacity-80 font-medium disabled:opacity-50"
                          >
                            {deletingId === s.id ? "..." : "Confirm"}
                          </button>
                          <button
                            onClick={() => setConfirmDelete(null)}
                            className="text-xs px-2 py-1 rounded-md bg-muted text-muted-foreground hover:bg-muted/80"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDelete(s.id)}
                          className="text-xs px-2 py-1 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors font-medium"
                        >
                          Delete
                        </button>
                      )}
                    </div>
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
