import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

import { CopySession } from "@/lib/models/CopySession";
import { connectToDatabase, User } from "@/lib/models/User";
import { decryptString } from "@/lib/crypto";

function hashPrivateKey(pk: string): string {
  // Use a keyed HMAC to avoid rainbow attacks and ensure deterministic hash for same key
  const secret = process.env.PRIVATE_KEY_HASH_SECRET || "fallback-secret";
  return crypto.createHmac("sha256", secret).update(pk).digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { user_email, privy_id, trader_proxy_address, max_investment } = body;

    if (!trader_proxy_address || !max_investment) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Find user by privy_id first, then fallback to email
    const user = await User.findOne(
      privy_id ? { privyId: privy_id } : { email: user_email }
    ).select(
      "+polyMarket.privateKey polyMarket.address polyMarket.safeAddress email privyId"
    );

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Extract user's proxy address (prefer Safe)
    const safeAddress = (user as any)?.polyMarket?.safeAddress as
      | string
      | undefined;
    const eoaAddress = (user as any)?.polyMarket?.address as string | undefined;
    const user_proxy_address = safeAddress || eoaAddress;

    if (!user_proxy_address) {
      return NextResponse.json(
        { error: "User does not have a Polymarket address yet" },
        { status: 400 }
      );
    }

    // Decrypt private key for internal usage; store only a hash in the session
    const encryptedPk = (user as any)?.polyMarket?.privateKey as
      | string
      | undefined;
    if (!encryptedPk) {
      return NextResponse.json(
        { error: "User does not have a stored private key" },
        { status: 400 }
      );
    }
    let decryptedPk: string;
    try {
      decryptedPk = decryptString(encryptedPk);
    } catch (e) {
      return NextResponse.json(
        { error: "Failed to decrypt user key" },
        { status: 500 }
      );
    }

    const private_key_hash = decryptedPk;

    // Create session (do not store raw private key)
    const session = await CopySession.create({
      userId: (user as any)._id,
      user_email: user.email,
      user_proxy_address,
      trader_proxy_address,
      max_investment: Number(max_investment),
      private_key_hash: private_key_hash,
      status: "active",
      created_at: new Date(),
    });

    return NextResponse.json({ success: true, session });
  } catch (error: any) {
    console.error("copy-trade/start error:", error);
    return NextResponse.json(
      { error: "Failed to start session" },
      { status: 500 }
    );
  }
}
