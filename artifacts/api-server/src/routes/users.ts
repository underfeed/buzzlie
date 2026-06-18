import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { createToken, hashPassword, verifyPassword, extractBearer, verifyToken } from "../lib/auth";

const router = Router();

const handleValidator = z
  .string()
  .min(3)
  .max(30)
  .regex(/^[a-zA-Z0-9_-]+$/, "Только буквы, цифры, _ и -");

const registerSchema = z.object({
  login: handleValidator,
  username: handleValidator,
  password: z.string().min(4),
});

const loginSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

export function formatUser(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    login: u.login,
    username: u.username,
    avatar: u.avatar,
    bio: u.bio ?? null,
    is_admin: u.isAdmin,
    muted_until: u.mutedUntil?.toISOString() ?? null,
    username_changed_at: u.usernameChangedAt?.toISOString() ?? null,
  };
}

export async function requireAuth(req: import("express").Request, res: import("express").Response) {
  const token = extractBearer(req.headers.authorization);
  if (!token) { res.status(401).json({ detail: "Не авторизован" }); return null; }
  try {
    const userId = verifyToken(token);
    const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
    if (!user) { res.status(401).json({ detail: "Не авторизован" }); return null; }
    return user;
  } catch {
    res.status(401).json({ detail: "Не авторизован" });
    return null;
  }
}

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ detail: parsed.error.issues[0]?.message ?? "Ошибка валидации" });
    return;
  }
  const { login, username, password } = parsed.data;

  const isAdmin = login.toLowerCase() === "underfeed" || username.toLowerCase() === "underfeed";

  const existing = await db.query.usersTable.findFirst({
    where: or(eq(usersTable.login, login), eq(usersTable.username, username)),
  });
  if (existing) {
    const taken = existing.login === login ? "логин" : "никнейм";
    res.status(400).json({ detail: `Этот ${taken} уже занят` });
    return;
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db.insert(usersTable).values({ login, username, passwordHash, isAdmin }).returning();
  const token = createToken(user.id);
  res.status(201).json({ access_token: token, token_type: "bearer", user: formatUser(user) });
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ detail: "Введите логин и пароль" });
    return;
  }
  const { login, password } = parsed.data;
  const user = await db.query.usersTable.findFirst({
    where: or(eq(usersTable.login, login), eq(usersTable.username, login)),
  });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    res.status(401).json({ detail: "Неверный логин или пароль" });
    return;
  }
  const token = createToken(user.id);
  res.json({ access_token: token, token_type: "bearer", user: formatUser(user) });
});

router.get("/me", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  res.json(formatUser(user));
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params["id"]);
  if (isNaN(id)) { res.status(404).json({ detail: "Пользователь не найден" }); return; }
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });
  if (!user) { res.status(404).json({ detail: "Пользователь не найден" }); return; }
  res.json({ id: user.id, username: user.username, avatar: user.avatar, bio: user.bio ?? null, is_admin: user.isAdmin, muted_until: user.mutedUntil?.toISOString() ?? null });
});

router.post("/admin/mute/:id", async (req, res) => {
  const admin = await requireAuth(req, res);
  if (!admin) return;
  if (!admin.isAdmin) { res.status(403).json({ detail: "Нет прав администратора" }); return; }

  const hours = Number(req.body.hours);
  if (isNaN(hours) || hours < 0 || hours > 720) {
    res.status(422).json({ detail: "От 0 до 720 часов" });
    return;
  }

  const targetId = Number(req.params["id"]);
  if (isNaN(targetId)) { res.status(404).json({ detail: "Пользователь не найден" }); return; }
  const target = await db.query.usersTable.findFirst({ where: eq(usersTable.id, targetId) });
  if (!target) { res.status(404).json({ detail: "Пользователь не найден" }); return; }
  if (target.isAdmin) { res.status(403).json({ detail: "Нельзя замьютить администратора" }); return; }

  const mutedUntil = hours === 0 ? null : new Date(Date.now() + hours * 3600000);
  const [updated] = await db.update(usersTable).set({ mutedUntil }).where(eq(usersTable.id, targetId)).returning();
  res.json({ id: updated.id, username: updated.username, avatar: updated.avatar, is_admin: updated.isAdmin, muted_until: updated.mutedUntil?.toISOString() ?? null });
});

export default router;
