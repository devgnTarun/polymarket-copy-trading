import { NextRequest, NextResponse } from "next/server";
import { createOrUpdateUser, sanitizeUser } from "@/lib/auth/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      privyId,
      email,
      walletAddress,
      walletType,
      displayName,
      profilePicture,
    } = body;

    if (!privyId) {
      return NextResponse.json(
        { error: "Privy ID is required" },
        { status: 400 }
      );
    }

    if (!email) {
      return NextResponse.json(
        { error: "Email is required for authentication" },
        { status: 400 }
      );
    }

    // Create or update user
    const user = await createOrUpdateUser({
      privyId,
      email,
      walletAddress,
      walletType,
      displayName,
      profilePicture,
    });

    const sanitizedUser = sanitizeUser(user);
    return NextResponse.json({
      success: true,
      user: sanitizedUser,
    });
  } catch (error: any) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to register user" },
      { status: 500 }
    );
  }
}
