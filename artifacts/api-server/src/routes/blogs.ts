import { Router } from "express";
import { db } from "@workspace/db";
import { blogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const publicRouter = Router();
const adminRouter = Router();

function requireAdmin(req: any, res: any, next: any) {
  if (req.headers["x-admin-phone"] !== "7818093944") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

// ─── Public routes ──────────────────────────────────────────────────────────

// GET /api/eden/blogs — published blogs (for app)
publicRouter.get("/blogs", async (_req, res) => {
  try {
    const blogs = await db
      .select()
      .from(blogsTable)
      .where(eq(blogsTable.isPublished, true))
      .orderBy(desc(blogsTable.publishedAt));
    return res.json(blogs);
  } catch {
    return res.status(500).json({ error: "Failed to fetch blogs" });
  }
});

// GET /api/eden/blogs/:id
publicRouter.get("/blogs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [blog] = await db.select().from(blogsTable).where(eq(blogsTable.id, id));
    if (!blog || !blog.isPublished) return res.status(404).json({ error: "Blog not found" });
    return res.json(blog);
  } catch {
    return res.status(500).json({ error: "Failed to fetch blog" });
  }
});

// ─── Admin routes ────────────────────────────────────────────────────────────

// GET /api/admin/blogs
adminRouter.get("/blogs", requireAdmin, async (_req, res) => {
  try {
    const blogs = await db.select().from(blogsTable).orderBy(desc(blogsTable.createdAt));
    return res.json(blogs);
  } catch {
    return res.status(500).json({ error: "Failed to fetch blogs" });
  }
});

// POST /api/admin/blogs
adminRouter.post("/blogs", requireAdmin, async (req, res) => {
  try {
    const { title, content, excerpt, coverImageUrl, author, tags, isPublished } = req.body;
    if (!title?.trim() || !content?.trim()) {
      return res.status(400).json({ error: "Title and content are required" });
    }
    const [blog] = await db
      .insert(blogsTable)
      .values({
        title: title.trim(),
        content: content.trim(),
        excerpt: excerpt?.trim() || null,
        coverImageUrl: coverImageUrl?.trim() || null,
        author: author?.trim() || "Eden Team",
        tags: tags?.trim() || null,
        isPublished: isPublished !== false,
        publishedAt: new Date(),
      })
      .returning();
    return res.status(201).json(blog);
  } catch (err) {
    console.error("[blogs] create error:", err);
    return res.status(500).json({ error: "Failed to create blog" });
  }
});

// PATCH /api/admin/blogs/:id — toggle publish
adminRouter.patch("/blogs/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { isPublished } = req.body;
    const [blog] = await db
      .update(blogsTable)
      .set({ isPublished })
      .where(eq(blogsTable.id, id))
      .returning();
    return res.json(blog);
  } catch {
    return res.status(500).json({ error: "Failed to update blog" });
  }
});

// DELETE /api/admin/blogs/:id
adminRouter.delete("/blogs/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(blogsTable).where(eq(blogsTable.id, id));
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: "Failed to delete blog" });
  }
});

export { publicRouter as blogPublicRouter, adminRouter as blogAdminRouter };
