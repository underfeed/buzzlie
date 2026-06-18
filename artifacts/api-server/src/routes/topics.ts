import { Router } from "express";
import { db } from "@workspace/db";
import { topicsTable, messagesTable, usersTable } from "@workspace/db";
import { eq, desc, count, inArray } from "drizzle-orm";
import { z } from "zod";
import path from "path";
import fs from "fs";
import multer from "multer";
import { requireAuth } from "./users";
import { broadcast } from "../lib/websocket";

const router = Router();

const COOLDOWN_MS = 60 * 60 * 1000;

const CHAT_UPLOADS_DIR = path.join(process.cwd(), "uploads", "chat");
fs.mkdirSync(CHAT_UPLOADS_DIR, { recursive: true });

const chatStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, CHAT_UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = file.mimetype === "image/png" ? "png" : "jpg";
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`);
  },
});

const chatUpload = multer({
  storage: chatStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/png", "image/jpeg", "image/jpg"].includes(file.mimetype)) cb(null, true);
    else cb(new Error("Только PNG и JPG файлы разрешены"));
  },
});

async function enrichTopics(topics: typeof topicsTable.$inferSelect[]) {
  if (!topics.length) return [];
  const ids = topics.map((t) => t.id);
  const counts = await db
    .select({ topicId: messagesTable.topicId, cnt: count() })
    .from(messagesTable)
    .where(inArray(messagesTable.topicId, ids))
    .groupBy(messagesTable.topicId);
  const cntMap = new Map(counts.map((c) => [c.topicId, Number(c.cnt)]));

  const creatorIds = [...new Set(topics.map((t) => t.creatorId))];
  const creators = await db.query.usersTable.findMany({
    where: inArray(usersTable.id, creatorIds),
    columns: { id: true, username: true },
  });
  const creatorMap = new Map(creators.map((u) => [u.id, u.username]));

  return topics.map((t) => ({
    id: t.id,
    title: t.title,
    creator_id: t.creatorId,
    creator_username: creatorMap.get(t.creatorId) ?? "unknown",
    created_at: t.createdAt.toISOString(),
    message_count: cntMap.get(t.id) ?? 0,
    is_pinned: t.isPinned,
  }));
}

router.get("/", async (_req, res) => {
  const topics = await db.query.topicsTable.findMany({
    orderBy: [desc(topicsTable.isPinned), desc(topicsTable.createdAt)],
  });
  res.json(await enrichTopics(topics));
});

router.post("/", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const schema = z.object({ title: z.string().min(3).max(150) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ detail: parsed.error.issues[0]?.message ?? "Ошибка" });
    return;
  }

  const since = new Date(Date.now() - COOLDOWN_MS);
  const recent = await db.query.topicsTable.findFirst({
    where: (t, { and, gte }) => and(eq(t.creatorId, user.id), gte(t.createdAt, since)),
  });
  if (recent) {
    const remaining = Math.ceil((recent.createdAt.getTime() + COOLDOWN_MS - Date.now()) / 60000);
    res.status(429).json({ detail: `Подождите ещё ${remaining} мин. перед созданием новой темы` });
    return;
  }

  const [topic] = await db.insert(topicsTable).values({ title: parsed.data.title.trim(), creatorId: user.id }).returning();
  const [enriched] = await enrichTopics([topic]);
  res.status(201).json(enriched);
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params["id"]);
  if (isNaN(id)) { res.status(404).json({ detail: "Тема не найдена" }); return; }
  const topic = await db.query.topicsTable.findFirst({ where: eq(topicsTable.id, id) });
  if (!topic) { res.status(404).json({ detail: "Тема не найдена" }); return; }
  const [enriched] = await enrichTopics([topic]);
  res.json(enriched);
});

router.patch("/:id/pin", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  if (!user.isAdmin) { res.status(403).json({ detail: "Нет прав администратора" }); return; }

  const id = Number(req.params["id"]);
  if (isNaN(id)) { res.status(404).json({ detail: "Тема не найдена" }); return; }
  const pinned = Boolean(req.body.pinned);
  const [topic] = await db.update(topicsTable).set({ isPinned: pinned }).where(eq(topicsTable.id, id)).returning();
  if (!topic) { res.status(404).json({ detail: "Тема не найдена" }); return; }
  const [enriched] = await enrichTopics([topic]);
  res.json(enriched);
});

router.get("/:id/messages", async (req, res) => {
  const topicId = Number(req.params["id"]);
  if (isNaN(topicId)) { res.status(404).json({ detail: "Тема не найдена" }); return; }
  const topic = await db.query.topicsTable.findFirst({ where: eq(topicsTable.id, topicId) });
  if (!topic) { res.status(404).json({ detail: "Тема не найдена" }); return; }

  const msgs = await db.query.messagesTable.findMany({
    where: eq(messagesTable.topicId, topicId),
    orderBy: [messagesTable.createdAt],
    limit: 200,
  });

  const userIds = [...new Set(msgs.map((m) => m.userId))];
  const users = userIds.length
    ? await db.query.usersTable.findMany({
        where: inArray(usersTable.id, userIds),
        columns: { id: true, username: true, avatar: true },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  res.json(
    msgs.map((m) => ({
      id: m.id,
      user_id: m.userId,
      username: userMap.get(m.userId)?.username ?? "unknown",
      avatar: userMap.get(m.userId)?.avatar ?? null,
      text: m.text,
      image_url: m.imageUrl ?? null,
      created_at: m.createdAt.toISOString(),
    }))
  );
});

router.post("/:id/upload", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const topicId = Number(req.params["id"]);
  if (isNaN(topicId)) { res.status(404).json({ detail: "Тема не найдена" }); return; }
  const topic = await db.query.topicsTable.findFirst({ where: eq(topicsTable.id, topicId) });
  if (!topic) { res.status(404).json({ detail: "Тема не найдена" }); return; }

  if (user.mutedUntil && new Date() < user.mutedUntil) {
    const until = user.mutedUntil.toLocaleString("ru-RU");
    res.status(403).json({ detail: `Вы замьючены до ${until}` });
    return;
  }

  chatUpload.single("file")(req, res, async (err) => {
    if (err) { res.status(400).json({ detail: err.message }); return; }
    if (!req.file) { res.status(400).json({ detail: "Файл не загружен" }); return; }

    const imageUrl = `/api/uploads/chat/${req.file.filename}`;
    const [msg] = await db
      .insert(messagesTable)
      .values({ topicId, userId: user.id, text: "", imageUrl })
      .returning();

    const payload = {
      type: "message",
      id: msg.id,
      user_id: user.id,
      username: user.username,
      avatar: user.avatar ?? null,
      text: "",
      image_url: imageUrl,
      created_at: msg.createdAt.toISOString(),
    };

    broadcast(topicId, payload);
    res.status(201).json(payload);
  });
});

router.delete("/:topicId/messages/:msgId", async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const topicId = Number(req.params["topicId"]);
  const msgId = Number(req.params["msgId"]);
  if (isNaN(topicId) || isNaN(msgId)) { res.status(404).json({ detail: "Не найдено" }); return; }

  const msg = await db.query.messagesTable.findFirst({ where: eq(messagesTable.id, msgId) });
  if (!msg || msg.topicId !== topicId) { res.status(404).json({ detail: "Сообщение не найдено" }); return; }

  if (msg.userId !== user.id && !user.isAdmin) {
    res.status(403).json({ detail: "Нельзя удалить чужое сообщение" });
    return;
  }

  if (msg.imageUrl?.startsWith("/api/uploads/chat/")) {
    const filePath = path.join(process.cwd(), msg.imageUrl.replace("/api/", ""));
    fs.unlink(filePath, () => {});
  }

  await db.delete(messagesTable).where(eq(messagesTable.id, msgId));
  broadcast(topicId, { type: "message_deleted", id: msgId });
  res.status(204).end();
});

export default router;
