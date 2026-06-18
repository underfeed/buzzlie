import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { api, PublicUser } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

export default function Profile() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { user: me } = useAuth();

  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api.users.getPublic(Number(id))
      .then(setProfile)
      .catch(() => setError("Пользователь не найден"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <p className="text-muted-foreground">{error || "Пользователь не найден"}</p>
        <button
          onClick={() => history.back()}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm"
        >
          Назад
        </button>
      </div>
    );
  }

  const isOwn = me?.id === profile.id;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button
            onClick={() => history.back()}
            className="p-2 -ml-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </button>
          <h1 className="font-semibold text-foreground">Профиль</h1>
          {isOwn && (
            <button
              onClick={() => setLocation("/settings")}
              className="ml-auto p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              title="Редактировать"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-8">
        <div className="flex flex-col items-center gap-4 mb-8">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              className="w-24 h-24 rounded-full object-cover ring-4 ring-border"
              alt={profile.username}
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center text-primary text-3xl font-bold ring-4 ring-border">
              {profile.username[0]?.toUpperCase()}
            </div>
          )}

          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-xl font-bold text-foreground">{profile.username}</h2>
              {profile.is_admin && (
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                  Админ
                </span>
              )}
              {profile.muted_until && new Date(profile.muted_until) > new Date() && (
                <span className="px-2 py-0.5 rounded-full bg-destructive/10 text-destructive text-xs font-medium">
                  Замьючен
                </span>
              )}
            </div>
            <p className="text-muted-foreground text-sm mt-1">ID: #{profile.id}</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl divide-y divide-border">
          <div className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">О себе</p>
            {profile.bio ? (
              <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap">{profile.bio}</p>
            ) : (
              <p className="text-muted-foreground text-sm italic">
                {isOwn ? "Добавьте описание в настройках" : "Пользователь не указал информацию о себе"}
              </p>
            )}
          </div>

          <div className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Никнейм</p>
            <p className="text-foreground text-sm font-medium">{profile.username}</p>
          </div>

          <div className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">ID</p>
            <p className="text-foreground text-sm font-mono">#{profile.id}</p>
          </div>
        </div>

        {isOwn && (
          <button
            onClick={() => setLocation("/settings")}
            className="w-full mt-4 py-2.5 rounded-xl border border-border text-foreground text-sm font-medium hover:bg-accent transition-colors"
          >
            Редактировать профиль
          </button>
        )}
      </main>
    </div>
  );
}
