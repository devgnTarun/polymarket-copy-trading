import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, User, IUser } from "@/lib/models/User";
import { Wallet } from "ethers";
import { encryptString } from "@/lib/crypto";

export interface AuthUser {
  id: string;
  privyId: string;
  email: string; // Required - no user without email
  walletAddress?: string;
  walletType?: "ethereum" | "solana";
  displayName?: string;
  profilePicture?: string;
  polyMarket?: {
    privateKey?: string;
    publicKey?: string;
    address?: string;
    safeAddress?: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export async function getUserByPrivyId(privyId: string): Promise<IUser | null> {
  try {
    await connectToDatabase();
    return await User.findOne({ privyId });
  } catch (error) {
    console.error("Error getting user by privy ID:", error);
    return null;
  }
}

export async function createOrUpdateUser(userData: {
  privyId: string;
  email: string; // Required - no user without email
  walletAddress?: string;
  walletType?: "ethereum" | "solana";
  displayName?: string;
  profilePicture?: string;
}): Promise<IUser> {
  try {
    await connectToDatabase();

    // Prefer match by privyId; if not found, fall back to email to prevent duplicates
    let existingUser = await User.findOne({ privyId: userData.privyId }).select(
      "+polyMarket.privateKey polyMarket.publicKey polyMarket.address"
    );
    if (!existingUser) {
      existingUser = await User.findOne({ email: userData.email }).select(
        "+polyMarket.privateKey polyMarket.publicKey polyMarket.address"
      );
    }

    if (existingUser) {
      // Update existing user
      const updateData: any = {};
      updateData.email = userData.email; // Always update email
      if (userData.walletAddress)
        updateData.walletAddress = userData.walletAddress;
      if (userData.walletType) updateData.walletType = userData.walletType;
      if (userData.displayName) updateData.displayName = userData.displayName;
      if (userData.profilePicture)
        updateData.profilePicture = userData.profilePicture;
      // Link privyId if missing or changed
      if (!existingUser.privyId || existingUser.privyId !== userData.privyId) {
        updateData.privyId = userData.privyId;
      }

      const updatedUser = await User.findByIdAndUpdate(
        existingUser._id,
        updateData,
        { new: true }
      ).select(
        "+polyMarket.privateKey polyMarket.publicKey polyMarket.address"
      );

      // Do NOT create or mutate Polymarket wallet here; handled by /api/wallet/create

      return updatedUser!;
    } else {
      // Create new user
      const newUser = new User({
        privyId: userData.privyId,
        email: userData.email,
        walletAddress: userData.walletAddress,
        walletType: userData.walletType || "ethereum",
        displayName: userData.displayName,
        profilePicture: userData.profilePicture,
      });

      // Do NOT initialize Polymarket wallet on create; handled by /api/wallet/create

      await newUser.save();
      return newUser;
    }
  } catch (error) {
    console.error("Error creating/updating user:", error);
    throw error;
  }
}

export function sanitizeUser(user: IUser): AuthUser {
  return {
    id: user._id.toString(),
    privyId: user.privyId,
    email: user.email,
    walletAddress: user.walletAddress,
    walletType: user.walletType,
    displayName: user.displayName,
    profilePicture: user.profilePicture,
    polyMarket: user.polyMarket,
    createdAt: (user as any).createdAt,
    updatedAt: (user as any).updatedAt,
  };
}
