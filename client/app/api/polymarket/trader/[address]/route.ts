import { NextRequest, NextResponse } from "next/server";
import { PolymarketAPI } from "@/lib/polymarket/api";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;

    if (!address || !address.startsWith("0x") || address.length !== 42) {
      return NextResponse.json(
        { error: "Invalid wallet address" },
        { status: 400 }
      );
    }

    const profile = await PolymarketAPI.getTraderProfile(address);

    return NextResponse.json(profile);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch trader profile" },
      { status: 500 }
    );
  }
}
