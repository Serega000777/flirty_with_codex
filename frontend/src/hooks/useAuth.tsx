import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  signInWithCustomToken,
} from "firebase/auth";
import { auth, googleProvider, appleProvider } from "../lib/firebase";

type AuthContextState = {
  user: User | null;
  loading: boolean;
  loginGoogle: () => Promise<void>;
  loginApple: () => Promise<void>;
  loginPhoneCustomToken: (token: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setLoading(false);
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      loginGoogle: async () => {
        await signInWithPopup(auth, googleProvider);
      },
      loginApple: async () => {
        await signInWithPopup(auth, appleProvider);
      },
      loginPhoneCustomToken: async (token: string) => {
        await signInWithCustomToken(auth, token);
      },
      logout: async () => {
        await signOut(auth);
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
