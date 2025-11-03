"use client";

import { useUser } from "@/lib/auth/hooks";
import { Button } from "@/components/ui/button";
import { usePrivy } from "@privy-io/react-auth";
import { User, LogOut } from "lucide-react";

interface UserProfileProps {
  variant?: "header" | "dropdown";
}

export function UserProfile({ variant = "header" }: UserProfileProps) {
  const { user, isLoading, isAuthenticated } = useUser();
  const { logout } = usePrivy();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-gray-200 animate-pulse" />
        <span className="text-sm font-bold text-gray-500">Loading...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  if (variant === "dropdown") {
    return (
      <div className="flex items-center gap-3 p-3 border-b-2 border-black">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-2 border-black flex items-center justify-center">
          {user.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.displayName || "User"}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <User className="h-5 w-5 text-white" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold truncate">{user.displayName || "User"}</p>
          <p className="text-xs text-gray-600 truncate">
            {user.walletAddress
              ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(
                  -4
                )}`
              : user.email}
          </p>
        </div>
        <Button
          onClick={logout}
          variant="ghost"
          size="sm"
          className="text-red-600 hover:text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-2 border-black flex items-center justify-center">
        {user.profilePicture ? (
          <img
            src={user.profilePicture}
            alt={user.displayName || "User"}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <User className="h-4 w-4 text-white" />
        )}
      </div>
      <div className="hidden sm:block">
        <p className="text-sm font-bold">{user.displayName || "User"}</p>
        <p className="text-xs text-gray-600">
          {user.walletAddress
            ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(
                -4
              )}`
            : user.email}
        </p>
      </div>
    </div>
  );
}
