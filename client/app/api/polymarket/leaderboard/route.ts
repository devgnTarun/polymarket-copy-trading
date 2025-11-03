import { NextRequest, NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/polymarket/leaderboard-api";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "50");
    const sortBy = (searchParams.get("sortBy") || "pnl") as
      | "pnl"
      | "volume"
      | "winRate"
      | "trades";
    const timePeriod = (searchParams.get("period") || "monthly") as
      | "today"
      | "weekly"
      | "monthly"
      | "all";
    const forceRefresh = searchParams.get("refresh") === "true";

    console.log(
      `Fetching leaderboard: limit=${limit}, sortBy=${sortBy}, period=${timePeriod}, refresh=${forceRefresh}`
    );

    // Fetch leaderboard data (cached for 5 minutes)
    const leaderboard = await getLeaderboard({
      limit,
      sortBy,
      timePeriod,
      forceRefresh,
    });

    console.log(`Leaderboard fetched: ${leaderboard.length} traders`);

    return NextResponse.json({
      success: true,
      count: leaderboard.length,
      data: leaderboard,
      cachedAt: Date.now(),
    });
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to fetch leaderboard";
    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
        details: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
