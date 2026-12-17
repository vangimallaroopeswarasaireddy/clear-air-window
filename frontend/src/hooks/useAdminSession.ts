import { useCallback, useState } from "react";

const SESSION_STORAGE_KEY = "caw_admin_session_key";

function readStoredSessionKey(): string {
  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export interface AdminSessionState {
  adminKey: string;
  isSignedIn: boolean;
  rememberInTab: boolean;
  setSessionKey: (key: string, rememberInTab: boolean) => void;
  clearSessionKey: () => void;
}

/**
 * Holds X-Admin-Key strictly in React state (and optionally sessionStorage for
 * the current browser tab only). Never hardcoded and never persisted to localStorage.
 */
export function useAdminSession(): AdminSessionState {
  const [adminKey, setAdminKey] = useState<string>(() => readStoredSessionKey());
  const [rememberInTab, setRememberInTab] = useState<boolean>(
    () => readStoredSessionKey().length > 0,
  );

  const setSessionKey = useCallback((key: string, remember: boolean) => {
    const trimmed = key.trim();
    setAdminKey(trimmed);
    setRememberInTab(remember);
    try {
      if (remember && trimmed.length > 0) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, trimmed);
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access restrictions; key stays in React memory state.
    }
  }, []);

  const clearSessionKey = useCallback(() => {
    setAdminKey("");
    setRememberInTab(false);
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  return {
    adminKey,
    isSignedIn: adminKey.length > 0,
    rememberInTab,
    setSessionKey,
    clearSessionKey,
  };
}
