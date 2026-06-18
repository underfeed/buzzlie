const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export interface User {
  id: number;
  login: string | null;
  username: string;
  avatar: string | null;
  bio: string | null;
  is_admin: boolean;
  muted_until: string | null;
}

export interface PublicUser {
  id: number;
  username: string;
  avatar: string | null;
  bio: string | null;
  is_admin: boolean;
  muted_until: string | null;
}

export interface Topic {
  id: number;
  title: string;
  creator_id: number;
  creator_username: string;
  created_at: string;
  message_count: number;
  is_pinned: boolean;
}

export interface Message {
  id: number;
  user_id: number;
  username: string;
  avatar: string | null;
  text: string;
  image_url: string | null;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface UserProfile {
  id: number;
  login: string | null;
  username: string;
  avatar: string | null;
  bio: string | null;
  is_admin: boolean;
  muted_until: string | null;
  username_changed_at: string | null;
}

function getToken(): string | null {
  return localStorage.getItem("buzzlie_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    let detail = `Ошибка ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {}
    throw new Error(detail);
  }

  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  auth: {
    register: (data: { login: string; username: string; password: string }): Promise<AuthResponse> =>
      request("/api/users/register", { method: "POST", body: JSON.stringify(data) }),

    login: (data: { login: string; password: string }): Promise<AuthResponse> =>
      request("/api/users/login", { method: "POST", body: JSON.stringify(data) }),

    me: (): Promise<User> => request("/api/users/me"),
  },

  users: {
    getPublic: (id: number): Promise<PublicUser> => request(`/api/users/${id}`),

    mute: (userId: number, hours: number): Promise<PublicUser> =>
      request(`/api/users/admin/mute/${userId}`, {
        method: "POST",
        body: JSON.stringify({ hours }),
      }),
  },

  topics: {
    list: (): Promise<Topic[]> => request("/api/topics"),

    create: (title: string): Promise<Topic> =>
      request("/api/topics", { method: "POST", body: JSON.stringify({ title }) }),

    get: (id: number): Promise<Topic> => request(`/api/topics/${id}`),

    pin: (id: number, pinned: boolean): Promise<Topic> =>
      request(`/api/topics/${id}/pin`, { method: "PATCH", body: JSON.stringify({ pinned }) }),

    messages: (id: number): Promise<Message[]> => request(`/api/topics/${id}/messages`),

    uploadImage: (topicId: number, file: File): Promise<Message> => {
      const token = getToken();
      const form = new FormData();
      form.append("file", file);
      return fetch(`${API_BASE}/api/topics/${topicId}/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      }).then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.detail || `Ошибка ${res.status}`);
        }
        return res.json();
      });
    },

    deleteMessage: (topicId: number, msgId: number): Promise<void> =>
      request(`/api/topics/${topicId}/messages/${msgId}`, { method: "DELETE" }),
  },

  settings: {
    getProfile: (): Promise<UserProfile> => request("/api/users/me"),

    changePassword: (data: { current_password: string; new_password: string }): Promise<UserProfile> =>
      request("/api/users/me/password", { method: "PATCH", body: JSON.stringify(data) }),

    changeUsername: (new_username: string): Promise<UserProfile> =>
      request("/api/users/me/username", { method: "PATCH", body: JSON.stringify({ new_username }) }),

    changeBio: (bio: string): Promise<UserProfile> =>
      request("/api/users/me/bio", { method: "PATCH", body: JSON.stringify({ bio }) }),

    uploadAvatar: (file: File): Promise<UserProfile> => {
      const token = getToken();
      const form = new FormData();
      form.append("file", file);
      return fetch(`${API_BASE}/api/users/me/avatar`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      }).then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.detail || `Ошибка ${res.status}`);
        }
        return res.json();
      });
    },
  },
};

export function buildWsUrl(topicId: number): string {
  const token = getToken();
  const base = API_BASE
    ? API_BASE.replace(/^http/, "ws")
    : `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`;
  return `${base}/ws/${topicId}${token ? `?token=${token}` : ""}`;
}
