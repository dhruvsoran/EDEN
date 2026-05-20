import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface Blog {
  id: number;
  title: string;
  content: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  author: string;
  tags: string | null;
  isPublished: boolean;
  publishedAt: string;
  createdAt: string;
}

const EMPTY_FORM = { title: "", content: "", excerpt: "", coverImageUrl: "", author: "Eden Team", tags: "" };

export default function Blogs() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [preview, setPreview] = useState<Blog | null>(null);

  const { data: blogs = [], isLoading } = useQuery<Blog[]>({
    queryKey: ["admin-blogs"],
    queryFn: () => api.get("/admin/blogs"),
  });

  const createBlog = useMutation({
    mutationFn: (body: typeof EMPTY_FORM) => api.post("/admin/blogs", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-blogs"] });
      setShowForm(false);
      setForm(EMPTY_FORM);
    },
  });

  const togglePublish = useMutation({
    mutationFn: ({ id, isPublished }: { id: number; isPublished: boolean }) =>
      api.patch(`/admin/blogs/${id}`, { isPublished }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-blogs"] }),
  });

  const deleteBlog = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/blogs/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-blogs"] });
      if (preview) setPreview(null);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    createBlog.mutate(form);
  }

  const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Blogs</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {blogs.length} post{blogs.length !== 1 ? "s" : ""} · visible in Eden AI app as a ticker
          </p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setPreview(null); }}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          {showForm ? "✕ Cancel" : "+ New Blog"}
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-card border border-border rounded-xl p-6 mb-6 space-y-4"
        >
          <h2 className="font-semibold text-foreground text-base mb-2">New Blog Post</h2>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Title *</label>
              <input
                className="w-full border border-border bg-background rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="e.g. Top 5 Tips to Score 90+ in Physics"
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Author</label>
              <input
                className="w-full border border-border bg-background rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Eden Team"
                value={form.author}
                onChange={e => setForm(f => ({ ...f, author: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Tags (comma-separated)</label>
              <input
                className="w-full border border-border bg-background rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Physics, JEE, Study Tips"
                value={form.tags}
                onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Short Excerpt</label>
              <input
                className="w-full border border-border bg-background rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="A one-line summary shown in the blog list"
                value={form.excerpt}
                onChange={e => setForm(f => ({ ...f, excerpt: e.target.value }))}
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Cover Image URL (optional)</label>
              <input
                className="w-full border border-border bg-background rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="https://example.com/image.jpg"
                value={form.coverImageUrl}
                onChange={e => setForm(f => ({ ...f, coverImageUrl: e.target.value }))}
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Content * <span className="font-normal">(Markdown supported)</span>
              </label>
              <textarea
                className="w-full border border-border bg-background rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono"
                rows={12}
                placeholder={"## Introduction\n\nWrite your blog content here. **Bold**, *italic*, and bullet lists work.\n\n- Tip 1\n- Tip 2\n\n## Section 2\n\nMore content..."}
                value={form.content}
                onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                required
              />
              <p className="text-xs text-muted-foreground mt-1">Supports Markdown: # headings, **bold**, *italic*, - lists, `code`</p>
            </div>
          </div>

          {createBlog.isError && (
            <p className="text-sm text-red-500">{(createBlog.error as Error)?.message}</p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={createBlog.isPending}
              className="bg-primary text-primary-foreground px-5 py-2 rounded-lg text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {createBlog.isPending ? "Publishing..." : "Publish Blog"}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }}
              className="border border-border text-muted-foreground px-5 py-2 rounded-lg text-sm hover:bg-accent transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Blog Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="font-bold text-foreground text-base truncate pr-4">{preview.title}</h2>
              <button onClick={() => setPreview(null)} className="text-muted-foreground hover:text-foreground text-lg leading-none">✕</button>
            </div>
            <div className="overflow-y-auto p-6 flex-1">
              {preview.excerpt && (
                <p className="text-sm text-muted-foreground italic mb-4 border-l-2 border-primary pl-3">{preview.excerpt}</p>
              )}
              <div className="flex gap-2 flex-wrap mb-4">
                {preview.tags?.split(",").map(t => (
                  <span key={t} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">{t.trim()}</span>
                ))}
              </div>
              <pre className="whitespace-pre-wrap text-sm text-foreground font-sans leading-relaxed">{preview.content}</pre>
            </div>
          </div>
        </div>
      )}

      {/* Blog List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">Loading blogs...</div>
      ) : blogs.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-4xl mb-3">📝</p>
          <p className="font-semibold text-foreground mb-1">No blogs yet</p>
          <p className="text-sm">Click "+ New Blog" to write your first post</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {blogs.map(blog => (
            <div key={blog.id} className="bg-card border border-border rounded-xl p-5 flex gap-4 items-start">
              {/* Cover thumbnail */}
              {blog.coverImageUrl ? (
                <img src={blog.coverImageUrl} alt="" className="w-20 h-20 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl">📄</span>
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2 mb-1">
                  <h3 className="font-semibold text-foreground text-sm leading-snug flex-1">{blog.title}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0 ${blog.isPublished ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {blog.isPublished ? "Published" : "Hidden"}
                  </span>
                </div>
                {blog.excerpt && (
                  <p className="text-xs text-muted-foreground mb-1.5 line-clamp-1">{blog.excerpt}</p>
                )}
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>✍️ {blog.author}</span>
                  {blog.tags && <span>🏷️ {blog.tags}</span>}
                  <span>📅 {fmtDate(blog.createdAt)}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => setPreview(blog)}
                  className="text-xs border border-border text-muted-foreground hover:bg-accent px-3 py-1.5 rounded-lg transition-colors"
                >
                  Preview
                </button>
                <button
                  onClick={() => togglePublish.mutate({ id: blog.id, isPublished: !blog.isPublished })}
                  disabled={togglePublish.isPending}
                  className={`text-xs px-3 py-1.5 rounded-lg transition-colors font-medium ${blog.isPublished ? "bg-yellow-50 text-yellow-700 hover:bg-yellow-100 border border-yellow-200" : "bg-green-50 text-green-700 hover:bg-green-100 border border-green-200"}`}
                >
                  {blog.isPublished ? "Hide" : "Publish"}
                </button>
                <button
                  onClick={() => { if (window.confirm("Delete this blog post?")) deleteBlog.mutate(blog.id); }}
                  disabled={deleteBlog.isPending}
                  className="text-xs bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
