import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, User } from "@/lib/models/User";
import { decryptString } from "@/lib/crypto";

/**
 * POST /api/wallet/export
 * Body: { privyId: string }
 *
 * Returns the decrypted private key for the caller's Polymarket wallet.
 * NOTE: This is for development/testing. Lock this down before production.
 */
export async function POST(req: NextRequest) {
  try {
    const { privyId } = await req.json();
    if (!privyId || typeof privyId !== "string") {
      return NextResponse.json(
        { error: "privyId is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await User.findOne({ privyId }).select(
      "+polyMarket.privateKey polyMarket.publicKey polyMarket.address"
    );
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const encrypted = (user as any)?.polyMarket?.privateKey as
      | string
      | undefined;
    if (!encrypted) {
      return NextResponse.json(
        { error: "No private key stored" },
        { status: 404 }
      );
    }

    const privateKey = decryptString(encrypted);

    return NextResponse.json({
      success: true,
      privateKey,
      address: (user as any)?.polyMarket?.address,
      publicKey: (user as any)?.polyMarket?.publicKey,
    });
  } catch (error: any) {
    console.error("Export private key error:", error);
    return NextResponse.json(
      { error: "Failed to export private key", details: error?.message },
      { status: 500 }
    );
  }
}
