// Polymarket API Client

import axios from "axios";
import type { PolymarketTrade, PolymarketActivity, TraderProfile, TraderStats } from "./types";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";

export class PolymarketAPI {
  /**
   * Get trades for a specific user
   * @param userAddress - User's wallet address (0x-prefixed)
   * @param limit - Number of trades to fetch (default: 100, max: 10000)
   * @param offset - Offset for pagination
   */
  static async getUserTrades(
    userAddress: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<PolymarketTrade[]> {
    try {
      const response = await axios.get<PolymarketTrade[]>(`${POLYMARKET_DATA_API}/trades`, {
        params: {
          user: userAddress,
          limit,
          offset,
        },
      });
      return response.data;
    } catch (error) {
      console.error("Error fetching user trades:", error);
      throw error;
    }
  }

  /**
   * Get activity (trades and other actions) for a specific user
   * @param userAddress - User's wallet address (0x-prefixed)
   * @param limit - Number of activities to fetch (default: 100, max: 500)
   * @param offset - Offset for pagination
   */
  static async getUserActivity(
    userAddress: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<PolymarketActivity[]> {
    try {
      const response = await axios.get<PolymarketActivity[]>(`${POLYMARKET_DATA_API}/activity`, {
        params: {
          user: userAddress,
          limit,
          offset,
        },
      });
      return response.data;
    } catch (error) {
      console.error("Error fetching user activity:", error);
      throw error;
    }
  }

  /**
   * Get only TRADE activities for a user (filters out SPLIT, MERGE, etc.)
   */
  static async getUserTradeActivity(
    userAddress: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<PolymarketActivity[]> {
    const activities = await this.getUserActivity(userAddress, limit, offset);
    return activities.filter((activity) => activity.type === "TRADE");
  }

  /**
   * Get new trades since a specific timestamp
   * @param userAddress - User's wallet address
   * @param sinceTimestamp - Unix timestamp to fetch trades after
   */
  static async getNewTrades(
    userAddress: string,
    sinceTimestamp: number
  ): Promise<PolymarketTrade[]> {
    const trades = await this.getUserTrades(userAddress, 100, 0);
    // Filter trades that are newer than the given timestamp
    return trades.filter((trade) => trade.timestamp > sinceTimestamp);
  }

  /**
   * Calculate trader statistics from their trade history
   */
  static calculateTraderStats(trades: PolymarketTrade[]): TraderStats {
    if (trades.length === 0) {
      return {
        address: "",
        totalTrades: 0,
        totalVolume: 0,
        winRate: 0,
        profitLoss: 0,
        lastTradeTimestamp: 0,
      };
    }

    const totalTrades = trades.length;
    const totalVolume = trades.reduce((sum, trade) => sum + trade.size * trade.price, 0);
    const lastTradeTimestamp = Math.max(...trades.map((t) => t.timestamp));

    // Note: Calculating actual P&L requires knowing the outcome of each market
    // For now, we'll estimate based on trade patterns
    // This is a simplified calculation and should be improved with actual market resolution data
    const profitLoss = 0; // TODO: Implement actual P&L calculation

    return {
      address: trades[0].proxyWallet,
      totalTrades,
      totalVolume,
      winRate: 0, // TODO: Calculate based on resolved markets
      profitLoss,
      lastTradeTimestamp,
    };
  }

  /**
   * Get a trader's profile with stats and recent trades
   */
  static async getTraderProfile(traderAddress: string): Promise<TraderProfile> {
    const trades = await this.getUserTrades(traderAddress, 50, 0);
    const stats = this.calculateTraderStats(trades);

    return {
      address: traderAddress,
      name: trades[0]?.name,
      pseudonym: trades[0]?.pseudonym,
      bio: trades[0]?.bio,
      profileImage: trades[0]?.profileImage,
      stats,
      recentTrades: trades.slice(0, 10),
    };
  }
}

