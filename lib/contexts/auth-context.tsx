"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useState } from "react";
import { auth, firebaseConfigured } from "@/lib/firebase";
import { apiRequest, closedPilot } from "@/lib/api";

type AuthContextValue = { user: User | null; loading: boolean };
const AuthContext = createContext<AuthContextValue>({ user: null, loading: true });

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);
  useEffect(() => {
    if (!firebaseConfigured) return;
    let generation = 0;
    const stop = onAuthStateChanged(auth, async (nextUser) => {
      const current = ++generation;
      let sessionUser = nextUser;
      if (closedPilot && nextUser) {
        setLoading(true);
        try {
          await apiRequest(nextUser, "v1/pilot/session");
        } catch {
          sessionUser = null;
        }
      }
      if (current === generation) {
        setUser(sessionUser);
        setLoading(false);
      }
    });
    return () => { generation++; stop(); };
  }, []);
  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
