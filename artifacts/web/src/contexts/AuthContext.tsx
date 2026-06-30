import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { api, User } from "@/lib/api";

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem("buzzlie_token")
  );
  // Загружаем кэшированного пользователя сразу — без спиннера
  const [user, setUser] = useState<User | null>(() => {
    const cached = localStorage.getItem("buzzlie_user");
    if (cached) {
      try { return JSON.parse(cached); } catch {}
    }
    return null;
  });
  // loading = true только если токен есть, но нет кэша (первый вход)
  const [loading, setLoading] = useState(() => {
    const hasToken = !!localStorage.getItem("buzzlie_token");
    const hasCached = !!localStorage.getItem("buzzlie_user");
    return hasToken && !hasCached;
  });
  const refreshUser = useCallback(async () => {
    try {
      const u = await api.auth.me();
      setUser(u);
      localStorage.setItem("buzzlie_user", JSON.stringify(u)); // кэшируем
    } catch {
      setUser(null);
      setToken(null);
      localStorage.removeItem("buzzlie_token");
      localStorage.removeItem("buzzlie_user");
    }
  }, []);
  useEffect(() => {
    if (token) {
      refreshUser().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token, refreshUser]);
  const login = useCallback((t: string, u: User) => {
    localStorage.setItem("buzzlie_token", t);
    localStorage.setItem("buzzlie_user", JSON.stringify(u)); // кэшируем
    setToken(t);
    setUser(u);
  }, []);
  const logout = useCallback(() => {
    localStorage.removeItem("buzzlie_token");
    localStorage.removeItem("buzzlie_user");
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (token) {
      refreshUser().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token, refreshUser]);

  const login = useCallback((t: string, u: User) => {
    localStorage.setItem("buzzlie_token", t);
    setToken(t);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("buzzlie_token");
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
