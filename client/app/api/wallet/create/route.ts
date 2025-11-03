import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, User } from "@/lib/models/User";
import { Wallet } from "ethers";
import { encryptString, decryptString } from "@/lib/crypto";

/**
 * POST /api/wallet/create
 * Body: { privyId: string }
 *
 * Generates a new EOA for Polymarket usage, encrypts the private key,
 * and stores it in the user's polyMarket fields. Does nothing if already present.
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

    console.log(user);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (user.polyMarket.privateKey) {
      console.log("Wallet already exists");
      return NextResponse.json({ success: true, alreadyExists: true });
    }

    // Generate a new EOA

    console.log("Creating new wallet");
    const wallet = Wallet.createRandom();
    const privateKey = wallet.privateKey;
    // In ethers v5, public key can be read via signingKey
    const publicKey = wallet._signingKey().publicKey;
    const address = wallet.address;
    // Encrypt private key before storing
    const encryptedPrivateKey = encryptString(privateKey);

    user.polyMarket = user.polyMarket || ({} as any);
    user.polyMarket.privateKey = encryptedPrivateKey;
    user.polyMarket.publicKey = publicKey;
    user.polyMarket.address = address;
    // safeAddress will be created later; leave as-is if present

    await user.save();

    return NextResponse.json({
      success: true,
      alreadyExists: false,
    });
  } catch (error: any) {
    console.error("Wallet creation error:", error);
    return NextResponse.json(
      { error: "Failed to create wallet", details: error?.message },
      { status: 500 }
    );
  }
}
