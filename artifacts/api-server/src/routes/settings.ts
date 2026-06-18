import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import multer from "multer";
import path from "path";
import fs from "fs";
import { z } from "zod";
import { requireAuth, formatUser } from "./users";
import { hashPassword, verifyPassword } from "../lib/auth";

const router = Router();

const UPLOADS_DIR = path.join(process.cwd(), "uploads", "avatars");
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = file.mimetype === "image/png" ? "png" : "jpg";
    cb(null, `${(req as any).userId}_${Date.now()}.${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/png", "image/jpeg", "image/jpg"].includes(file.mimetype)) cb(null, true);
    else cb(new Error("Только PNG и JPG файлы разрешены"));
  },
});

router.get("/", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  res.json(formatUser(user));
});

router.patch("/password", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const schema = z.object({ current_password: z.string(), new_password: z.string().min(4) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ detail: parsed.error.issues[0]?.message }); return; }
  if (!(await verifyPassword(parsed.data.current_password, user.passwordHash))) {
    res.status(400).json({ detail: "Текущий пароль введён неверно" });
    return;
  }
  const passwordHash = await hashPassword(parsed.data.new_password);
  const [updated] = await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, user.id)).returning();
  res.json(formatUser(updated));
});

router.patch("/username", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const schema = z.object({
    new_username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_-]+$/, "Только буквы, цифры, _ и -"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ detail: parsed.error.issues[0]?.message }); return; }

  if (user.usernameChangedAt) {
    const elapsed = Date.now() - user.usernameChangedAt.getTime();
    if (elapsed < 3 * 3600000) {
      const remaining = Math.ceil((3 * 3600000 - elapsed) / 60000);
      res.status(429).json({ detail: `Подождите ещё ${Math.floor(remaining / 60)}ч ${remaining % 60}мин.` });
      return;
    }
  }

  const newUsername = parsed.data.new_username;
  if (newUsername.toLowerCase() === user.username.toLowerCase()) {
    res.status(400).json({ detail: "Это уже ваше текущее имя" });
    return;
  }

  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.username, newUsername) });
  if (existing) { res.status(400).json({ detail: "Это имя уже занято" }); return; }

  const [updated] = await db.update(usersTable)
    .set({ username: newUsername, usernameChangedAt: new Date() })
    .where(eq(usersTable.id, user.id))
    .returning();
  res.json(formatUser(updated));
});

router.patch("/bio", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const schema = z.object({ bio: z.string().max(300) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(422).json({ detail: "Не более 300 символов" }); return; }
  const bio = parsed.data.bio.trim() || null;
  const [updated] = await db.update(usersTable).set({ bio }).where(eq(usersTable.id, user.id)).returning();
  res.json(formatUser(updated));
});

router.post("/avatar", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  (req as any).userId = user.id;

  upload.single("file")(req, res, async (err) => {
    if (err) { res.status(400).json({ detail: err.message }); return; }
    if (!req.file) { res.status(400).json({ detail: "Файл не загружен" }); return; }

    if (user.avatar?.startsWith("/api/uploads/")) {
      const oldPath = path.join(process.cwd(), user.avatar.replace("/api/", ""));
      fs.unlink(oldPath, () => {});
    }

    const avatarUrl = `/api/uploads/avatars/${req.file.filename}`;
    const [updated] = await db.update(usersTable).set({ avatar: avatarUrl }).where(eq(usersTable.id, user.id)).returning();
    res.json(formatUser(updated));
  });
});

export default router;
