import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { api, Topic, Message, buildWsUrl } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface WsMessage {
  type: string;
  id?: number;
  user_id?: number;
  username?: string;
  avatar?: string | null;
  text?: string;
  image_url?: string | null;
  created_at?: string;
  online?: number;
  detail?: string;
}

function formatTime(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
}

function Avatar({ username, avatar, size = 32, onClick }: {
  username: string;
  avatar: string | null | undefined;
  size?: number;
  onClick?: () => void;
}) {
  const cls = onClick ? "cursor-pointer hover:opacity-80 transition-opacity shrink-0" : "shrink-0";
  if (avatar) {
    return (
      <img
        src={avatar}
        className={`rounded-full object-cover ${cls}`}
        style={{ width: size, height: size }}
        alt={username}
        onClick={onClick}
      />
    );
  }
  return (
    <div
      className={`rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold ${cls}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      onClick={onClick}
    >
      {username?.[0]?.toUpperCase()}
    </div>
  );
}

export default function Chat() {
  const { id } = useParams<{ id: string }>();
  const topicId = Number(id);
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  const [topic, setTopic] = useState<Topic | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [online, setOnline] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [wsStatus, setWsStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [muteError, setMuteError] = useState("");
  const [uploading, setUploading] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    api.topics.get(topicId).then(setTopic).catch(() => setLocation("/"));
    api.topics.messages(topicId).then(setMessages).catch(() => {});
  }, [topicId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const connect = useCallback(() => {
    const ws = new WebSocket(buildWsUrl(topicId));
    wsRef.current = ws;
    setWsStatus("connecting");

    ws.onopen = () => setWsStatus("connected");

    ws.onmessage = (evt) => {
      const data: WsMessage = JSON.parse(evt.data);
      if (data.type === "message") {
        const msg: Message = {
          id: data.id!,
          user_id: data.user_id!,
          username: data.username!,
          avatar: data.avatar ?? null,
          text: data.text ?? "",
          image_url: data.image_url ?? null,
          created_at: data.created_at!,
        };
        setMessages((prev) => {
          if (prev.find((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      } else if (data.type === "message_deleted") {
        setMessages((prev) => prev.filter((m) => m.id !== data.id));
      } else if (data.type === "user_joined" || data.type === "user_left") {
        setOnline(data.online ?? 0);
      } else if (data.type === "joined") {
        setOnline(data.online ?? 0);
      } else if (data.type === "error") {
        setMuteError(data.detail || "Ошибка");
        setTimeout(() => setMuteError(""), 4000);
      }
    };

    ws.onclose = () => {
      setWsStatus("disconnected");
      reconnectTimer.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => { ws.close(); };
  }, [topicId]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    if (t.length > 2000) { setError("Сообщение слишком длинное"); return; }
    wsRef.current.send(JSON.stringify({ text: t }));
    setText("");
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await api.topics.uploadImage(topicId, file);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
      setTimeout(() => setError(""), 4000);
    } finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  async function handleMute(userId: number, hours: number) {
    try {
      await api.users.mute(userId, hours);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Ошибка");
      setTimeout(() => setError(""), 3000);
    }
  }

  async function handleDeleteMessage(msgId: number) {
    try {
      await api.topics.deleteMessage(topicId, msgId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Ошибка удаления");
      setTimeout(() => setError(""), 3000);
    }
  }

  const [contextMenu, setContextMenu] = useState<{
    x: number; y: number; msgId: number; userId: number; username: string; isOwn: boolean;
  } | null>(null);

  function onMsgRightClick(e: React.MouseEvent, msg: Message) {
    const isOwn = msg.user_id === user?.id;
    const canDelete = isOwn || user?.is_admin;
    const canMute = user?.is_admin && !isOwn;
    if (!canDelete && !canMute) return;
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, msgId: msg.id, userId: msg.user_id, username: msg.username, isOwn });
  }

  useEffect(() => {
    const handler = () => setContextMenu(null);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  return (
    <div className="flex flex-col h-screen bg-background">
      <header className="shrink-0 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <button
            onClick={() => setLocation("/")}
            className="p-2 -ml-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-foreground truncate leading-tight">
              {topic?.title ?? "Загрузка..."}
            </h2>
            <p className="text-xs text-muted-foreground">
              {wsStatus === "connected" ? `${online} онлайн` : wsStatus === "connecting" ? "подключение..." : "нет соединения"}
            </p>
          </div>
          <div className={`w-2 h-2 rounded-full shrink-0 ${
            wsStatus === "connected" ? "bg-green-500" : wsStatus === "connecting" ? "bg-yellow-500 animate-pulse" : "bg-red-500"
          }`} />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
          {messages.map((msg) => {
            const isOwn = msg.user_id === user?.id;
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${isOwn ? "flex-row-reverse" : ""}`}
                onContextMenu={(e) => onMsgRightClick(e, msg)}
              >
                {!isOwn && (
                  <Avatar
                    username={msg.username}
                    avatar={msg.avatar}
                    size={32}
                    onClick={() => setLocation(`/profile/${msg.user_id}`)}
                  />
                )}
                <div className={`max-w-[75%] ${isOwn ? "items-end" : "items-start"} flex flex-col gap-0.5`}>
                  {!isOwn && (
                    <button
                      className="text-xs font-medium text-primary px-1 hover:underline text-left"
                      onClick={() => setLocation(`/profile/${msg.user_id}`)}
                    >
                      {msg.username}
                    </button>
                  )}
                  {msg.image_url ? (
                    <div className={`rounded-2xl overflow-hidden border border-border ${isOwn ? "rounded-tr-sm" : "rounded-tl-sm"}`}>
                      <img
                        src={msg.image_url}
                        alt="изображение"
                        className="max-w-[280px] max-h-[360px] object-contain block cursor-pointer"
                        onClick={() => window.open(msg.image_url!, "_blank")}
                      />
                    </div>
                  ) : (
                    <div className={`px-3 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isOwn
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-card border border-border text-foreground rounded-tl-sm"
                    }`}>
                      {msg.text}
                    </div>
                  )}
                  <span className="text-[11px] text-muted-foreground px-1">{formatTime(msg.created_at)}</span>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      {(error || muteError) && (
        <div className="mx-4 mb-2 px-3 py-2 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20 text-center">
          {error || muteError}
        </div>
      )}

      <div className="shrink-0 border-t border-border bg-card/80 backdrop-blur-sm">
        <form onSubmit={sendMessage} className="max-w-3xl mx-auto px-4 py-3 flex gap-2 items-center">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            className="hidden"
            onChange={handleImageUpload}
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={wsStatus !== "connected" || uploading}
            className="p-2.5 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors disabled:opacity-40 shrink-0"
            title="Отправить изображение"
          >
            {uploading ? (
              <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>
              </svg>
            )}
          </button>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={wsStatus === "connected" ? "Напишите сообщение..." : "Нет соединения..."}
            disabled={wsStatus !== "connected"}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm disabled:opacity-50"
            maxLength={2000}
          />
          <button
            type="submit"
            disabled={wsStatus !== "connected" || !text.trim()}
            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-40 shrink-0"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M22 2 11 13M22 2 15 22 11 13 2 9l20-7z"/>
            </svg>
          </button>
        </form>
      </div>

      {contextMenu && (
        <div
          className="fixed z-50 bg-card border border-border rounded-xl shadow-lg py-1 min-w-40 text-sm"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 text-muted-foreground text-xs font-medium border-b border-border mb-1">
            {contextMenu.username}
          </div>
          {!contextMenu.isOwn && (
            <button
              className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-foreground"
              onClick={() => { setLocation(`/profile/${contextMenu.userId}`); setContextMenu(null); }}
            >
              Открыть профиль
            </button>
          )}
          {user?.is_admin && !contextMenu.isOwn && (
            <>
              <button className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-foreground" onClick={() => { handleMute(contextMenu.userId, 1); setContextMenu(null); }}>
                Заглушить на 1 час
              </button>
              <button className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-foreground" onClick={() => { handleMute(contextMenu.userId, 24); setContextMenu(null); }}>
                Заглушить на 24 часа
              </button>
              <button className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-destructive" onClick={() => { handleMute(contextMenu.userId, 720); setContextMenu(null); }}>
                Заглушить на 30 дней
              </button>
              <button className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-foreground" onClick={() => { handleMute(contextMenu.userId, 0); setContextMenu(null); }}>
                Снять мут
              </button>
              <div className="border-t border-border mt-1" />
            </>
          )}
          <button
            className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-destructive"
            onClick={() => { handleDeleteMessage(contextMenu.msgId); setContextMenu(null); }}
          >
            Удалить сообщение
          </button>
        </div>
      )}
    </div>
  );
}
