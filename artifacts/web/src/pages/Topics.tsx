import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { api, Topic } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { BuzzlieLogo } from "@/components/Logo";

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "только что";
  if (mins < 60) return `${mins} мин. назад`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ч. назад`;
  const days = Math.floor(hrs / 24);
  return `${days} дн. назад`;
}

export default function Topics() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [createError, setCreateError] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  async function load() {
    try {
      const data = await api.topics.list();
      setTopics(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError("");
    setCreateLoading(true);
    try {
      const t = await api.topics.create(newTitle.trim());
      setTopics((prev) => [t, ...prev]);
      setNewTitle("");
      setCreating(false);
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Ошибка создания");
    } finally {
      setCreateLoading(false);
    }
  }

  async function handlePin(topic: Topic) {
    try {
      const updated = await api.topics.pin(topic.id, !topic.is_pinned);
      setTopics((prev) =>
        prev
          .map((t) => (t.id === topic.id ? updated : t))
          .sort((a, b) =>
            b.is_pinned !== a.is_pinned
              ? Number(b.is_pinned) - Number(a.is_pinned)
              : new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
      );
    } catch {}
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BuzzlieLogo size={28} className="text-primary" />
            <h1 className="text-xl font-bold text-primary">buzzlie</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
            >
              {theme === "dark" ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              )}
            </button>
            <button
              onClick={() => setLocation("/settings")}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-accent transition-colors text-sm"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  className="w-6 h-6 rounded-full object-cover"
                  alt={user.username}
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                  {user?.username?.[0]?.toUpperCase()}
                </div>
              )}
              <span className="text-foreground font-medium hidden sm:inline">
                {user?.username}
              </span>
            </button>
            <button
              onClick={logout}
              className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              title="Выйти"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">Темы</h2>
          <button
            onClick={() => setCreating(true)}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path d="M12 5v14M5 12h14"/>
            </svg>
            Создать тему
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreate}
            className="mb-4 p-4 bg-card border border-border rounded-xl"
          >
            <label className="block text-sm font-medium text-foreground mb-2">
              Название темы
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="О чём будем говорить?"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm mb-3"
              autoFocus
              maxLength={150}
            />
            {createError && (
              <p className="text-destructive text-sm mb-3">{createError}</p>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={createLoading || !newTitle.trim()}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {createLoading ? "Создание..." : "Создать"}
              </button>
              <button
                type="button"
                onClick={() => { setCreating(false); setCreateError(""); setNewTitle(""); }}
                className="px-4 py-2 rounded-lg border border-border text-foreground text-sm font-medium hover:bg-accent transition-colors"
              >
                Отмена
              </button>
            </div>
          </form>
        )}

        {loading && (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="text-center py-8 text-destructive text-sm">{error}</div>
        )}

        {!loading && !error && topics.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-4xl mb-3">💬</p>
            <p className="font-medium">Тем пока нет</p>
            <p className="text-sm mt-1">Создайте первую!</p>
          </div>
        )}

        <div className="space-y-2">
          {topics.map((topic) => (
            <div
              key={topic.id}
              onClick={() => setLocation(`/chat/${topic.id}`)}
              className="group relative flex items-start gap-3 p-4 bg-card border border-border rounded-xl cursor-pointer hover:border-primary/40 hover:bg-accent/30 transition-all"
            >
              {topic.is_pinned && (
                <span className="absolute top-2 right-2 text-xs text-primary font-medium flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/>
                  </svg>
                  закреплено
                </span>
              )}
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-foreground truncate pr-16 group-hover:text-primary transition-colors">
                  {topic.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {topic.creator_username} · {timeAgo(topic.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-auto">
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                  </svg>
                  {topic.message_count}
                </span>
                {user?.is_admin && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handlePin(topic); }}
                    className={`p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all text-xs ${
                      topic.is_pinned
                        ? "text-primary bg-primary/10 hover:bg-primary/20"
                        : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                    }`}
                    title={topic.is_pinned ? "Открепить" : "Закрепить"}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/>
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
