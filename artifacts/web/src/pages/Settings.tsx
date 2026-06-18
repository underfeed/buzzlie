import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { api, UserProfile } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

type Section = "profile" | "password" | "username";

export default function Settings() {
  const [, setLocation] = useLocation();
  const { user, refreshUser } = useAuth();
  const [section, setSection] = useState<Section>("profile");
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [pwdForm, setPwdForm] = useState({ current: "", next: "" });
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);

  const [usernameVal, setUsernameVal] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [usernameSuccess, setUsernameSuccess] = useState("");
  const [usernameLoading, setUsernameLoading] = useState(false);

  const [bioVal, setBioVal] = useState("");
  const [bioError, setBioError] = useState("");
  const [bioSuccess, setBioSuccess] = useState("");
  const [bioLoading, setBioLoading] = useState(false);

  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.settings.getProfile().then((p) => {
      setProfile(p);
      setBioVal(p.bio ?? "");
    }).catch(() => {});
  }, []);

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdError(""); setPwdSuccess(""); setPwdLoading(true);
    try {
      await api.settings.changePassword({ current_password: pwdForm.current, new_password: pwdForm.next });
      setPwdSuccess("Пароль изменён");
      setPwdForm({ current: "", next: "" });
      setTimeout(() => setPwdSuccess(""), 3000);
    } catch (err: unknown) {
      setPwdError(err instanceof Error ? err.message : "Ошибка");
    } finally { setPwdLoading(false); }
  }

  async function handleUsername(e: React.FormEvent) {
    e.preventDefault();
    setUsernameError(""); setUsernameSuccess(""); setUsernameLoading(true);
    try {
      const updated = await api.settings.changeUsername(usernameVal.trim());
      setProfile(updated);
      await refreshUser();
      setUsernameSuccess("Никнейм изменён");
      setUsernameVal("");
      setTimeout(() => setUsernameSuccess(""), 3000);
    } catch (err: unknown) {
      setUsernameError(err instanceof Error ? err.message : "Ошибка");
    } finally { setUsernameLoading(false); }
  }

  async function handleBio(e: React.FormEvent) {
    e.preventDefault();
    setBioError(""); setBioSuccess(""); setBioLoading(true);
    try {
      const updated = await api.settings.changeBio(bioVal);
      setProfile(updated);
      setBioSuccess("Bio сохранено");
      setTimeout(() => setBioSuccess(""), 3000);
    } catch (err: unknown) {
      setBioError(err instanceof Error ? err.message : "Ошибка");
    } finally { setBioLoading(false); }
  }

  async function handleAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(""); setAvatarLoading(true);
    try {
      const updated = await api.settings.uploadAvatar(file);
      setProfile(updated);
      await refreshUser();
    } catch (err: unknown) {
      setAvatarError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setAvatarLoading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button
            onClick={() => setLocation("/")}
            className="p-2 -ml-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </button>
          <h1 className="font-semibold text-foreground">Настройки</h1>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center gap-4">
            <div className="relative">
              {profile?.avatar ? (
                <img src={profile.avatar} className="w-16 h-16 rounded-full object-cover" alt={profile.username} />
              ) : (
                <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xl font-bold">
                  {user?.username?.[0]?.toUpperCase()}
                </div>
              )}
              <button
                onClick={() => fileInput.current?.click()}
                disabled={avatarLoading}
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm"
                title="Изменить аватар"
              >
                {avatarLoading ? (
                  <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="10" height="10" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z"/>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path d="M12 5v14M5 12h14"/>
                  </svg>
                )}
              </button>
              <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/jpg" className="hidden" onChange={handleAvatar} />
            </div>
            <div>
              <p className="font-semibold text-foreground">{profile?.username}</p>
              <p className="text-sm text-muted-foreground">@{user?.login}</p>
              {user?.is_admin && (
                <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                  Администратор
                </span>
              )}
            </div>
          </div>
          {avatarError && <p className="text-destructive text-sm mt-3">{avatarError}</p>}
          <p className="text-xs text-muted-foreground mt-3">PNG или JPG, не более 2 МБ</p>
        </div>

        <div className="flex gap-2 bg-card border border-border rounded-xl p-1">
          {(["profile", "password", "username"] as Section[]).map((s) => (
            <button
              key={s}
              onClick={() => setSection(s)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                section === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "profile" ? "Профиль" : s === "password" ? "Пароль" : "Никнейм"}
            </button>
          ))}
        </div>

        {section === "profile" && (
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-xl p-5 space-y-3">
              <h3 className="font-medium text-foreground">Информация профиля</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Никнейм</span>
                  <span className="text-foreground font-medium">{profile?.username}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Логин</span>
                  <span className="text-foreground">@{user?.login}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">ID</span>
                  <span className="text-foreground font-mono">#{user?.id}</span>
                </div>
                {profile?.username_changed_at && (
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Ник изменён</span>
                    <span className="text-foreground text-xs">{new Date(profile.username_changed_at).toLocaleString("ru-RU")}</span>
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleBio} className="bg-card border border-border rounded-xl p-5 space-y-3">
              <h3 className="font-medium text-foreground">О себе</h3>
              <textarea
                value={bioVal}
                onChange={(e) => setBioVal(e.target.value)}
                placeholder="Расскажите о себе..."
                maxLength={300}
                rows={4}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm resize-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{bioVal.length}/300</span>
                <div className="flex items-center gap-3">
                  {bioError && <p className="text-destructive text-sm">{bioError}</p>}
                  {bioSuccess && <p className="text-green-600 text-sm">{bioSuccess}</p>}
                  <button
                    type="submit"
                    disabled={bioLoading}
                    className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {bioLoading ? "Сохранение..." : "Сохранить"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {section === "password" && (
          <form onSubmit={handlePassword} className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h3 className="font-medium text-foreground">Изменить пароль</h3>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">Текущий пароль</label>
              <input
                type="password"
                value={pwdForm.current}
                onChange={(e) => setPwdForm((f) => ({ ...f, current: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">Новый пароль <span className="text-xs">(мин. 4 символа)</span></label>
              <input
                type="password"
                value={pwdForm.next}
                onChange={(e) => setPwdForm((f) => ({ ...f, next: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                required
                minLength={4}
              />
            </div>
            {pwdError && <p className="text-destructive text-sm">{pwdError}</p>}
            {pwdSuccess && <p className="text-green-600 text-sm">{pwdSuccess}</p>}
            <button type="submit" disabled={pwdLoading} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
              {pwdLoading ? "Сохранение..." : "Изменить пароль"}
            </button>
          </form>
        )}

        {section === "username" && (
          <form onSubmit={handleUsername} className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h3 className="font-medium text-foreground">Изменить никнейм</h3>
            <p className="text-xs text-muted-foreground">Никнейм можно менять раз в 3 часа. Текущий: <strong>{profile?.username}</strong></p>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">Новый никнейм</label>
              <input
                type="text"
                value={usernameVal}
                onChange={(e) => setUsernameVal(e.target.value)}
                placeholder="От 3 до 30 символов"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                required
                minLength={3}
                maxLength={30}
              />
            </div>
            {usernameError && <p className="text-destructive text-sm">{usernameError}</p>}
            {usernameSuccess && <p className="text-green-600 text-sm">{usernameSuccess}</p>}
            <button type="submit" disabled={usernameLoading || !usernameVal.trim()} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
              {usernameLoading ? "Сохранение..." : "Изменить никнейм"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
