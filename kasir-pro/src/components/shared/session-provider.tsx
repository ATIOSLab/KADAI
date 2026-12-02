"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch, ApiError } from "@/lib/api";
import type { SessionUser } from "@/lib/session";
import type { CapabilityMap } from "@/lib/capabilities";

export type ClientSessionStore = {
  id: string;
  name: string;
  tier: string;
  businessType: string;
  taxType?: string;
  taxRate?: number;
  taxInclusive?: boolean;
  serviceChargeRate?: number;
  enableRounding?: boolean;
  costingMethod?: string;
  maxCashierDiscountPercent?: number;
};

export type ClientSessionUser = SessionUser & {
  capabilities?: CapabilityMap;
  store?: ClientSessionStore | null;
};

export interface SessionContextValue {
  user: ClientSessionUser | null;
  loading: boolean;
  error: ApiError | null;
  version: number;
  refreshSession: (options?: { broadcast?: boolean }) => Promise<ClientSessionUser | null>;
  updateSessionUser: (
    updater:
      | ClientSessionUser
      | null
      | ((prev: ClientSessionUser | null) => ClientSessionUser | null),
    options?: { broadcast?: boolean }
  ) => void;
}

const SESSION_SYNC_KEY = "kadai:session-sync";
const SESSION_EVENT_NAME = "kadai:session-updated";

const SessionContext = createContext<SessionContextValue | null>(null);

function broadcastSessionSync() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_SYNC_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota/private mode failures
  }
  window.dispatchEvent(new CustomEvent(SESSION_EVENT_NAME));
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [version, setVersion] = useState(0);

  const refreshSession = useCallback(
    async (options?: { broadcast?: boolean }): Promise<ClientSessionUser | null> => {
      try {
        const response = await apiFetch<{ data: ClientSessionUser }>(
          "/api/auth/session",
          { cache: "no-store" }
        );
        setUser(response.data);
        setError(null);
        setVersion((v) => v + 1);
        if (options?.broadcast) {
          broadcastSessionSync();
        }
        return response.data;
      } catch (caughtError) {
        if (caughtError instanceof ApiError && caughtError.status === 401) {
          setUser(null);
          setError(null);
        } else {
          setError(caughtError instanceof ApiError ? caughtError : null);
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const updateSessionUser: SessionContextValue["updateSessionUser"] = useCallback(
    (updater, options) => {
      setUser((prev) => (typeof updater === "function" ? updater(prev) : updater));
      setVersion((v) => v + 1);
      if (options?.broadcast !== false) {
        broadcastSessionSync();
      }
    },
    []
  );

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_SYNC_KEY) {
        void refreshSession();
      }
    };
    const onCustomSync = () => {
      // Allow cross-instance listeners without looping back into broadcast
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(SESSION_EVENT_NAME, onCustomSync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(SESSION_EVENT_NAME, onCustomSync);
    };
  }, [refreshSession]);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      loading,
      error,
      version,
      refreshSession,
      updateSessionUser,
    }),
    [user, loading, error, version, refreshSession, updateSessionUser]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionContext(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSessionUser harus digunakan di dalam SessionProvider");
  }
  return ctx;
}
