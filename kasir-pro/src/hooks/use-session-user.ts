"use client";

import {
  useSessionContext,
  type ClientSessionStore,
  type ClientSessionUser,
  type SessionContextValue,
} from "@/components/shared/session-provider";

export type { ClientSessionStore, ClientSessionUser, SessionContextValue };

export function useSessionUser(): SessionContextValue {
  return useSessionContext();
}
