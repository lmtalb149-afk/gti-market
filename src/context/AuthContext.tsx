import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { AvatarStyle, Gender, NotificationItem, TalentSpecialty, User, UserRole } from '../types';
import { apiFetch, getMemoryToken, setMemoryToken, ApiError } from '../lib/api';

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  major?: string;
  password: string;
  confirmPassword: string;
  role: UserRole;
  gender?: Gender;
  alias_name?: string;
  specialty?: TalentSpecialty;
  skills?: string;
  avatar_style?: AvatarStyle;
  phone?: string;
}

export interface NotificationCounts {
  pendingFemaleRequestsCount: number;
  approvedFemaleRequestsCount: number;
  pendingMaleHireRequestsCount: number;
  unreadCount: number;
  items: NotificationItem[];
}

const EMPTY_NOTIFICATIONS: NotificationCounts = {
  pendingFemaleRequestsCount: 0,
  approvedFemaleRequestsCount: 0,
  pendingMaleHireRequestsCount: 0,
  unreadCount: 0,
  items: [],
};

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  setupRequired: boolean;
  setupError: string;
  setupSql: string;
  notifications: NotificationCounts;
  notificationsVersion: number;
  sessionOrderIds: Record<string, string>;
  rememberSessionOrder: (workId: string, orderId: string) => void;
  checkHealth: () => Promise<boolean>;
  login: (name: string, password: string, role?: UserRole) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeNotificationsPayload(data: Partial<NotificationCounts> | null | undefined): NotificationCounts {
  return {
    pendingFemaleRequestsCount: Number(data?.pendingFemaleRequestsCount) || 0,
    approvedFemaleRequestsCount: Number(data?.approvedFemaleRequestsCount) || 0,
    pendingMaleHireRequestsCount: Number(data?.pendingMaleHireRequestsCount) || 0,
    unreadCount: Number(data?.unreadCount) || 0,
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [setupSql, setSetupSql] = useState('');
  const [notifications, setNotifications] = useState<NotificationCounts>(EMPTY_NOTIFICATIONS);
  const [notificationsVersion, setNotificationsVersion] = useState(0);
  const [sessionOrderIds, setSessionOrderIds] = useState<Record<string, string>>({});

  const rememberSessionOrder = useCallback((workId: string, orderId: string) => {
    setSessionOrderIds((prev) => ({ ...prev, [workId]: orderId }));
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const health = await apiFetch<{
        ok: boolean;
        setupRequired: boolean;
        error?: string;
        sql?: string;
      }>('/api/health');
      setSetupRequired(Boolean(health.setupRequired));
      setSetupError(health.setupRequired ? (health.error || '') : '');
      if (health.sql) setSetupSql(health.sql);
      return !health.setupRequired;
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.setupRequired || err.status === 503) {
          setSetupRequired(true);
          setSetupError(err.message || 'تعذر الاتصال بقاعدة البيانات.');
          if (err.sql) setSetupSql(err.sql);
        }
      }
      return false;
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<NotificationCounts>('/api/my-notifications');
      setNotifications(normalizeNotificationsPayload(data));
    } catch {
      setNotifications(EMPTY_NOTIFICATIONS);
    }
  }, []);

  const markNotificationRead = useCallback(async (notificationId: string) => {
    if (!notificationId) return;
    setNotifications((prev) => {
      const updatedItems = prev.items.map((item) =>
        item.id === notificationId ? { ...item, isUnread: false } : item
      );
      return {
        ...prev,
        items: updatedItems,
        unreadCount: updatedItems.filter((item) => item.isUnread).length,
      };
    });
    try {
      const data = await apiFetch<NotificationCounts>('/api/my-notifications/read', {
        method: 'POST',
        body: JSON.stringify({ notificationId }),
      });
      setNotifications(normalizeNotificationsPayload(data));
    } catch {
      // Keep optimistic state if offline transiently
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => ({
      ...prev,
      unreadCount: 0,
      items: prev.items.map((item) => ({ ...item, isUnread: false })),
    }));
    try {
      const data = await apiFetch<NotificationCounts>('/api/my-notifications/read', {
        method: 'POST',
        body: JSON.stringify({ all: true }),
      });
      setNotifications(normalizeNotificationsPayload(data));
    } catch {
      // Ignore transient error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(data.user);
    } catch (err) {
      if (err instanceof ApiError && err.setupRequired) {
        setSetupRequired(true);
        setSetupError(err.message || '');
        if (err.sql) setSetupSql(err.sql);
      }
      setUser(null);
      setMemoryToken(null);
      setNotifications(EMPTY_NOTIFICATIONS);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await checkHealth();
      if (active) {
        await refreshUser();
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [checkHealth, refreshUser]);

  // Real-time SSE notification stream (Node server) + graceful polling on serverless (Vercel)
  const authUserId = user?.id ?? '';
  useEffect(() => {
    if (!authUserId) {
      setNotifications(EMPTY_NOTIFICATIONS);
      return;
    }

    refreshNotifications();

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let pollMode = false;
    let lastSnapshot = '';

    const syncNotificationsSnapshot = async () => {
      try {
        const data = await apiFetch<NotificationCounts>('/api/my-notifications');
        const normalized = normalizeNotificationsPayload(data);
        setNotifications(normalized);
        const signature = `${normalized.unreadCount}:${normalized.pendingFemaleRequestsCount}:${normalized.approvedFemaleRequestsCount}:${normalized.pendingMaleHireRequestsCount}:${normalized.items[0]?.id ?? ''}`;
        if (lastSnapshot && signature !== lastSnapshot) {
          setNotificationsVersion((v) => v + 1);
        }
        lastSnapshot = signature;
      } catch {
        // Keep current notifications on transient network errors
      }
    };

    const connectStream = async () => {
      if (cancelled || pollMode) return;
      controller = new AbortController();
      const headers = new Headers();
      const token = getMemoryToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      try {
        const res = await fetch('/api/notifications/stream', {
          headers,
          credentials: 'include',
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error('SSE unavailable');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const dataLine = frame
              .split('\n')
              .find((line) => line.startsWith('data:'));
            if (!dataLine) continue;
            try {
              const evt = JSON.parse(dataLine.slice(5).trim()) as {
                type?: string;
                mode?: string;
              };
              if (evt.mode === 'poll') {
                pollMode = true;
                break;
              }
              if (evt.type && evt.type !== 'connected') {
                await refreshNotifications();
                setNotificationsVersion((v) => v + 1);
              }
            } catch {
              // Ignore malformed heartbeat/data chunk
            }
          }
          if (pollMode) break;
        }
      } catch {
        // Fall back to polling / reconnect below
      }

      if (!cancelled && !pollMode) {
        reconnectTimer = setTimeout(connectStream, 5000);
      }
    };

    connectStream();
    const fallbackTimer = setInterval(() => {
      syncNotificationsSnapshot();
    }, 15000);

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(fallbackTimer);
      if (controller) controller.abort();
    };
  }, [authUserId, refreshNotifications]);

  const login = async (name: string, password: string, role?: UserRole) => {
    const data = await apiFetch<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ name, password, role }),
    });
    setMemoryToken(data.token);
    setUser(data.user);
    await refreshUser();
    return data.user;
  };

  const register = async (payload: RegisterPayload) => {
    const data = await apiFetch<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setMemoryToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setMemoryToken(null);
      setUser(null);
      setNotifications(EMPTY_NOTIFICATIONS);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setupRequired,
        setupError,
        setupSql,
        notifications,
        notificationsVersion,
        sessionOrderIds,
        rememberSessionOrder,
        checkHealth,
        login,
        register,
        logout,
        refreshUser,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

