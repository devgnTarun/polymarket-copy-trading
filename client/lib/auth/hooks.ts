"use client";

import { useAuth } from "@/lib/auth/AuthProvider";

export function useUser() {
  const { user, isLoading, isAuthenticated } = useAuth();
  return { user, isLoading, isAuthenticated };
}
