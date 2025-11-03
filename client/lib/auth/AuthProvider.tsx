"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { usePrivy } from "@privy-io/react-auth";
import { AuthUser } from "@/lib/auth/auth";

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { user: privyUser, authenticated, ready } = usePrivy();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!user && authenticated;

  const refreshUser = useCallback(async () => {
    if (!privyUser || !authenticated) {
      setUser(null);
      return;
    }

    console.log("AuthProvider: Privy user data:", {
      id: privyUser.id,
      email: privyUser.email?.address,
      wallet: privyUser.wallet?.address,
      walletType: privyUser.wallet?.walletClientType,
      google: privyUser.google,
      apple: privyUser.apple,
    });

    // Get email from various sources
    const userEmail =
      privyUser.email?.address ||
      privyUser.google?.email ||
      privyUser.apple?.email ||
      `${privyUser.wallet?.address?.slice(0, 8)}@wallet.local`; // Fallback email

    console.log("AuthProvider: Using email:", userEmail);

    try {
      setIsLoading(true);

      // Read-only fetch first; do not mutate
      const meRes = await fetch(
        `/api/auth/me?privyId=${encodeURIComponent(
          privyUser.id
        )}&email=${encodeURIComponent(userEmail)}`
      );

      if (meRes.ok) {
        const data = await meRes.json();
        setUser(data.user);
        // Ensure a Polymarket wallet exists for this user (no-op if exists)
        try {
          await fetch("/api/wallet/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ privyId: privyUser.id }),
          });
        } catch (e) {
          console.error("AuthProvider: wallet create failed", e);
        }
      } else if (meRes.status === 404) {
        // Only register if user does not exist
        const regRes = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            privyId: privyUser.id,
            email: userEmail,
            walletAddress: privyUser.wallet?.address,
            walletType: "ethereum",
            displayName: userEmail.includes("@")
              ? userEmail.split("@")[0]
              : userEmail,
            profilePicture:
              (privyUser.google as any)?.picture ||
              (privyUser.apple as any)?.picture ||
              undefined,
          }),
        });

        if (regRes.ok) {
          const data = await regRes.json();
          setUser(data.user);
          try {
            await fetch("/api/wallet/create", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ privyId: privyUser.id }),
            });
          } catch (e) {
            console.error("AuthProvider: wallet create failed", e);
          }
        } else {
          const txt = await regRes.text();
          console.error("AuthProvider: register failed:", txt);
        }
      } else {
        const txt = await meRes.text();
        console.error("AuthProvider: failed to fetch user:", txt);
      }
    } catch (error) {
      console.error("Error refreshing user:", error);
    } finally {
      setIsLoading(false);
    }
  }, [privyUser, authenticated]);

  // Initialize auth state when Privy is ready
  useEffect(() => {
    if (ready) {
      if (authenticated && privyUser) {
        refreshUser();
      } else {
        setUser(null);
        setIsLoading(false);
      }
    }
  }, [ready, authenticated, privyUser, refreshUser]);

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
