import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { db } from "@workspace/db";
import { usersTable, topicsTable, messagesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { verifyToken } from "./auth";
import { logger } from "./logger";

export const wss = new WebSocketServer({ noServer: true });

const rooms = new Map<number, Set<WebSocket>>();

function send(ws: WebSocket, data: object) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

export async function broadcast(topicId: number, data: object, exclude?: WebSocket) {
  const room = rooms.get(topicId);
  if (!room) return;
  const payload = JSON.stringify(data);
  const dead: WebSocket[] = [];
  for (const client of room) {
    if (client === exclude) continue;
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    } else {
      dead.push(client);
    }
  }
  dead.forEach((ws) => room.delete(ws));
}

wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
  const url = new URL(req.url!, "http://localhost");
  const parts = url.pathname.split("/");
  const topicId = parseInt(parts[parts.length - 1], 10);
  const token = url.searchParams.get("token");

  if (!token) {
    send(ws, { type: "error", detail: "Требуется авторизация" });
    ws.close(4001);
    return;
  }

  let userId: number;
  try {
    userId = verifyToken(token);
  } catch {
    send(ws, { type: "error", detail: "Неверный токен" });
    ws.close(4001);
    return;
  }

  const [user, topic] = await Promise.all([
    db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) }),
    db.query.topicsTable.findFirst({ where: eq(topicsTable.id, topicId) }),
  ]);

  if (!user || !topic) {
    send(ws, { type: "error", detail: "Не найдено" });
    ws.close(4004);
    return;
  }

  if (!rooms.has(topicId)) rooms.set(topicId, new Set());
  rooms.get(topicId)!.add(ws);
  const online = rooms.get(topicId)!.size;

  send(ws, { type: "joined", topic_id: topicId, username: user.username, online });
  broadcast(topicId, { type: "user_joined", username: user.username, online }, ws);

  ws.on("message", async (raw) => {
    let data: { text?: string };
    try { data = JSON.parse(raw.toString()); } catch { return; }
    const text = (data.text ?? "").trim();
    if (!text || text.length > 2000) return;

    const freshUser = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
    if (freshUser?.mutedUntil && new Date() < freshUser.mutedUntil) {
      const until = freshUser.mutedUntil.toLocaleString("ru-RU");
      send(ws, { type: "error", detail: `Вы замьючены до ${until}` });
      return;
    }

    const [msg] = await db
      .insert(messagesTable)
      .values({ topicId, userId, text })
      .returning();

    broadcast(topicId, {
      type: "message",
      id: msg.id,
      user_id: userId,
      username: freshUser?.username ?? user.username,
      avatar: freshUser?.avatar ?? user.avatar,
      text,
      image_url: null,
      created_at: msg.createdAt.toISOString(),
    });
  });

  ws.on("close", () => {
    rooms.get(topicId)?.delete(ws);
    const nowOnline = rooms.get(topicId)?.size ?? 0;
    broadcast(topicId, { type: "user_left", username: user.username, online: nowOnline });
    logger.info({ topicId, userId }, "ws disconnected");
  });

  ws.on("error", (err) => logger.error({ err, topicId, userId }, "ws error"));
});

export function handleUpgrade(req: IncomingMessage, socket: import("stream").Duplex, head: Buffer) {
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit("connection", ws, req);
  });
}
