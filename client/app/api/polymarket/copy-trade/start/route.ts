import { NextRequest, NextResponse } from "next/server";
import { copyTradingService } from "@/lib/polymarket/copy-trading";
import type { CopyTradeConfig } from "@/lib/polymarket/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { traderAddress, userAddress, budget, copyRatio } = body;

    // Validate inputs
    if (
      !traderAddress ||
      !traderAddress.startsWith("0x") ||
      traderAddress.length !== 42
    ) {
      return NextResponse.json(
        { error: "Invalid trader address" },
        { status: 400 }
      );
    }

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

    if (!budget || budget <= 0) {
      return NextResponse.json(
        { error: "Invalid budget amount" },
        { status: 400 }
      );
    }

    // Initialize copy session state; timestamps are handled in UTC seconds
    // lastProcessedTimestamp ensures we only act on trades strictly AFTER init
    const config: CopyTradeConfig = {
      traderAddress,
      userAddress,
      budget,
      isActive: true,
      lastProcessedTimestamp: Math.floor(Date.now() / 1000), // current UTC seconds
      copyRatio: copyRatio || 0.1, // copy 10% of trader's size by default
    };

    // Start copy trading with a polling loop (service polls every ~1-3s)
    // Callback fires whenever a fresh trade is detected & (sim)executed
    copyTradingService.startCopyTrading(config, (execution) => {
      console.log("New copy trade execution:", execution);
      // In a real app, you might want to:
      // 1. Store this in a database
      // 2. Send a notification to the user
      // 3. Update the UI via WebSocket
    });

    return NextResponse.json({
      success: true,
      message: "Copy trading started successfully",
      config,
    });
  } catch (error) {
    console.error("Error starting copy trade:", error);
    return NextResponse.json(
      { error: "Failed to start copy trading" },
      { status: 500 }
    );
  }
}
