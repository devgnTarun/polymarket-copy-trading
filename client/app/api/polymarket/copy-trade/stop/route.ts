import { NextRequest, NextResponse } from "next/server";
import { copyTradingService } from "@/lib/polymarket/copy-trading";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { traderAddress, userAddress } = body;

    // Validate inputs
    if (!traderAddress || !traderAddress.startsWith("0x") || traderAddress.length !== 42) {
      return NextResponse.json(
        { error: "Invalid trader address" },
        { status: 400 }
      );
    }

    if (!userAddress || !userAddress.startsWith("0x") || userAddress.length !== 42) {
      return NextResponse.json(
        { error: "Invalid user address" },
        { status: 400 }
      );
    }

    // Stop copy trading
    copyTradingService.stopCopyTrading(userAddress, traderAddress);

    return NextResponse.json({
      success: true,
      message: "Copy trading stopped successfully",
    });
  } catch (error) {
    console.error("Error stopping copy trade:", error);
    return NextResponse.json(
      { error: "Failed to stop copy trading" },
      { status: 500 }
    );
  }
}

