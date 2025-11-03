import { NextRequest, NextResponse } from "next/server";
import axios from "axios";

/**
 * GET /api/polymarket/check-account?address=0x...
 * Check if a Polymarket account is set up and ready to trade
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const address = searchParams.get("address");

    if (!address || !address.startsWith("0x") || address.length !== 42) {
      return NextResponse.json(
        { error: "Invalid wallet address" },
        { status: 400 }
      );
    }

    let hasProfile = false;
    let hasTrades = false;
    let tradeCount = 0;

    try {
      const profileResponse = await axios.get(
        `https://data-api.polymarket.com/trader/${address}`,
        { timeout: 10000 }
      );

      if (profileResponse.data && profileResponse.data.id) {
        hasProfile = true;
        console.log(
          `✅ Profile found for ${address}:`,
          profileResponse.data.username || "No username"
        );
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log(`❌ No profile found for ${address}`);
      } else {
        console.error("Error checking profile:", error.message);
        // Don't fail completely, continue with other checks
      }
    }

    // Check 2: Does the account have any trades? Get actual count
    try {
      // First get a small sample to check if trades exist
      const tradesResponse = await axios.get(
        `https://data-api.polymarket.com/trades`,
        {
          params: {
            user: address,
            limit: 10, // Get more trades to better assess activity
          },
          timeout: 10000,
        }
      );

      if (tradesResponse.data && tradesResponse.data.length > 0) {
        hasTrades = true;
        tradeCount = tradesResponse.data.length;
        console.log(`✅ Found ${tradeCount} recent trades for ${address}`);

        // If we got 10 trades, there might be more - get total count
        if (tradesResponse.data.length === 10) {
          try {
            const countResponse = await axios.get(
              `https://data-api.polymarket.com/trades`,
              {
                params: {
                  user: address,
                  limit: 1,
                  offset: 0,
                },
                timeout: 5000,
              }
            );
            // Note: The API might not return total count, so we'll use what we have
          } catch (countError) {
            console.log("Could not get total trade count, using sample count");
          }
        }
      } else {
        console.log(`❌ No trades found for ${address}`);
      }
    } catch (error: any) {
      console.error("Error checking trades:", error.message);
    }

    // Determine account status - account is ready if it has a profile OR trades
    // (not requiring both, as a new account might have profile but no trades yet)
    const isReady = hasProfile || hasTrades;

    const response = {
      address,
      isReady,
      hasProfile,
      hasTrades,
      tradeCount,
      message: isReady
        ? "✅ Account is ready for copy trading"
        : hasProfile
        ? "⚠️ Account has profile but no trades yet. Consider making a small trade to activate the account."
        : "❌ Account not found on Polymarket. Please create an account first.",
      setupInstructions: isReady
        ? null
        : hasProfile
        ? {
            step1: "Go to https://polymarket.com",
            step2: `Connect wallet: ${address}`,
            step3: "Place at least one trade (even $1)",
            step4: "Wait for confirmation",
            step5: "Then try copy trading again",
          }
        : {
            step1: "Go to https://polymarket.com",
            step2: `Connect wallet: ${address}`,
            step3: "Create a Polymarket account",
            step4: "Place at least one trade (even $1)",
            step5: "Then try copy trading again",
          },
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error("Error checking account:", error);
    return NextResponse.json(
      {
        error: "Failed to check account",
        details: error.message,
      },
      { status: 500 }
    );
  }
}
