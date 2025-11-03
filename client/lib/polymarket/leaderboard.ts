// Polymarket Leaderboard API Integration

import axios from "axios";

const POLYMARKET_LEADERBOARD_API = "https://data-api.polymarket.com";

export interface LeaderboardEntry {
  address: string;
  name?: string;
  pseudonym?: string;
  bio?: string;
  profileImage?: string;
  profileImageOptimized?: string;
  volume: number;
  volumeRank: number;
  pnl: number;
  pnlRank: number;
  markets: number;
  marketsRank: number;
  winRate?: number;
}

export interface LeaderboardResponse {
  data: LeaderboardEntry[];
  count: number;
}

/**
 * Fetch the Polymarket leaderboard
 * @param limit - Number of traders to fetch (default: 100, max: 1000)
 * @param offset - Offset for pagination
 * @param orderBy - Sort by: volume, pnl, or markets (default: pnl)
 */
export async function getLeaderboard(
  limit: number = 100,
  offset: number = 0,
  orderBy: "volume" | "pnl" | "markets" = "pnl"
): Promise<LeaderboardEntry[]> {
  try {
    const response = await axios.get<LeaderboardEntry[]>(
      `${POLYMARKET_LEADERBOARD_API}/leaderboard`,
      {
        params: {
          limit,
          offset,
          order_by: orderBy,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    throw error;
  }
}

/**
 * Get top traders by profit/loss
 */
export async function getTopTradersByPnL(limit: number = 10): Promise<LeaderboardEntry[]> {
  return getLeaderboard(limit, 0, "pnl");
}

/**
 * Get top traders by volume
 */
export async function getTopTradersByVolume(limit: number = 10): Promise<LeaderboardEntry[]> {
  return getLeaderboard(limit, 0, "volume");
}

/**
 * Get top traders by number of markets traded
 */
export async function getTopTradersByMarkets(limit: number = 10): Promise<LeaderboardEntry[]> {
  return getLeaderboard(limit, 0, "markets");
}

/**
 * Format leaderboard entry for display
 */
export function formatLeaderboardEntry(entry: LeaderboardEntry) {
  const address = entry.address || "0x0000000000000000000000000000000000000000";
  const pnl = entry.pnl || 0;
  const volume = entry.volume || 0;

  return {
    address,
    name: entry.name || entry.pseudonym || `Trader ${address.slice(0, 6)}`,
    avatar: entry.profileImage || entry.profileImageOptimized,
    profitLoss: pnl >= 0 ? `+$${pnl.toLocaleString()}` : `-$${Math.abs(pnl).toLocaleString()}`,
    volume: `$${volume.toLocaleString()}`,
    volumeRaw: volume,
    pnlRaw: pnl,
    markets: entry.markets || 0,
    winRate: entry.winRate ? `${(entry.winRate * 100).toFixed(1)}%` : "N/A",
    rank: entry.pnlRank || entry.volumeRank || 0,
  };
}

