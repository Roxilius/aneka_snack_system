import { create } from "zustand";
import type { User } from "@anekasnack/types";
import { registerReset } from "@/src/stores/reset-registry";

export type AuthStatus = "idle" | "authenticated" | "unauthenticated";

interface AuthState {
  user: User | null;
  status: AuthStatus;
  setUser: (user: User | null) => void;
  setStatus: (status: AuthStatus) => void;
}

const initial = { user: null as User | null, status: "idle" as AuthStatus };

export const useAuthStore = create<AuthState>((set) => ({
  ...initial,
  setUser: (user) => set({ user, status: user ? "authenticated" : "unauthenticated" }),
  setStatus: (status) => set({ status }),
}));

// Logout membersihkan store efemeral via registry.
registerReset(() => useAuthStore.setState({ ...initial, status: "unauthenticated" }));
