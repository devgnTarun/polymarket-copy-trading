import { NextRequest, NextResponse } from "next/server";
import { polymarketClobService } from "@/lib/polymarket/clob-client";
import { funderResolver } from "@/lib/polymarket/funder-resolver";
import { SignatureType } from "@polymarket/clob-client";

/**
 * POST /api/polymarket/keys
 * Derive L2 API credentials for a user
 *
 * This is a one-time setup per user that:
 * 1. Resolves the user's Polymarket proxy (funder) address
 * 2. Derives L2 API credentials from their wallet signature
 * 3. Stores the credentials securely (encrypted)
 *
 * Request body:
 * {
 *   userAddress: string;      // User's EOA address
 *   privateKey?: string;      // Private key (for testing only - use signature in production)
 *   signature?: string;       // EIP-712 signature (production)
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userAddress, privateKey, signature } = body;

    // Validate input
    if (
      !userAddress ||
      !userAddress.startsWith("0x") ||
      userAddress.length !== 42
    ) {
      return NextResponse.json(
        { error: "Invalid user address" },
        { status: 400 }
      );
    }

    if (!privateKey && !signature) {
      return NextResponse.json(
        { error: "Either privateKey or signature is required" },
        { status: 400 }
      );
    }

    console.log(`Deriving L2 keys for user: ${userAddress}`);

    // Step 1: Resolve funder (proxy) address
    const funderInfo = await funderResolver.resolveFunder(userAddress);

    console.log(`Funder address: ${funderInfo.address}`);
    console.log(`Funder type: ${funderInfo.type}`);
    console.log(`Is deployed: ${funderInfo.isDeployed}`);

    // Step 2: Initialize CLOB client
    // In production, use signature instead of privateKey
    const signer = privateKey || signature;

    await polymarketClobService.initialize(
      signer,
      funderInfo.address,
      SignatureType.EOA // Use EOA for browser wallets
    );

    // Step 3: Derive L2 API credentials
    const credentials = await polymarketClobService.deriveApiCredentials();

    console.log("L2 API credentials derived successfully");

    // Step 4: Store credentials securely
    // TODO: Implement database storage with encryption
    // For now, we'll return them (DO NOT DO THIS IN PRODUCTION!)

    // In production:
    // await storeEncryptedCredentials(userAddress, credentials);

    return NextResponse.json({
      success: true,
      funderAddress: funderInfo.address,
      funderType: funderInfo.type,
      isDeployed: funderInfo.isDeployed,
      // WARNING: Do not return credentials in production!
      // This is for testing only
      credentials:
        process.env.NODE_ENV === "development" ? credentials : undefined,
    });
  } catch (error: any) {
    console.error("Error deriving L2 keys:", error);
    return NextResponse.json(
      {
        error: "Failed to derive L2 API keys",
        details: error.message,
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/polymarket/keys
 * Check if user has L2 API credentials set up
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userAddress = searchParams.get("userAddress");

    if (!userAddress) {
      return NextResponse.json(
        { error: "userAddress is required" },
        { status: 400 }
      );
    }

    // TODO: Check database for stored credentials
    // For now, return false
    const hasCredentials = false;

    return NextResponse.json({
      hasCredentials,
      userAddress,
    });
  } catch (error: any) {
    console.error("Error checking L2 keys:", error);
    return NextResponse.json(
      { error: "Failed to check L2 API keys" },
      { status: 500 }
    );
  }
}
