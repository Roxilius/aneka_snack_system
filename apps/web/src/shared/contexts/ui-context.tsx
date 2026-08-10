"use client";

import { createContext, useContext, useMemo, useState } from "react";

/**
 * SLOT — Context UI global kecil (prompt §3 "Context kecil untuk UI global (sidebar/tab)"
 * & §4 struktur `shared/contexts/`). Disediakan siap-pakai; fase UI/UX yang me-mount
 * `<UiProvider>` di shell & mengonsumsi `useUi()`. Bukan store data (data = props RSC/URL).
 */
interface UiContextValue {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const value = useMemo<UiContextValue>(
    () => ({ sidebarCollapsed, toggleSidebar: () => setSidebarCollapsed((v) => !v) }),
    [sidebarCollapsed],
  );
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi(): UiContextValue {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi harus dipakai di dalam <UiProvider>");
  return ctx;
}
