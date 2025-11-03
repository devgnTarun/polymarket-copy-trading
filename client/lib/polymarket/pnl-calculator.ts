// P&L Calculator - Calculates profit/loss for trades and positions

import axios from "axios";
import type { PolymarketTrade } from "./types";
import { positionTracker } from "./position-tracker";

export interface TradeWithPnl extends PolymarketTrade {
  pnl: number;
  pnlType: "unrealized" | "realized" | "final";
  pnlStatus: "profit" | "loss" | "breakeven";
  currentPrice?: number;
  marketResolved?: boolean;
  winningOutcome?: string;
}

export interface MarketData {
  slug: string;
  closed: boolean;
  resolvedOutcome?: string;
  tokens: Array<{
    outcome: string;
    price: number;
  }>;
}

export class PnlCalculator {
  private marketCache: Map<string, { data: MarketData; timestamp: number }> = new Map();
  private cacheDuration = 30000; // 30 seconds

  /**
   * Enrich a trade with P&L information
   */
  async enrichTradeWithPnl(
    trade: PolymarketTrade,
    userId: string
  ): Promise<TradeWithPnl> {
    try {
      // Get market data
      const market = await this.getMarketData(trade.slug);
      
      // Get position for this trade
      const position = positionTracker.getPosition(userId, trade.conditionId, trade.outcome);

      let pnl = 0;
      let pnlType: "unrealized" | "realized" | "final" = "unrealized";
      let currentPrice = trade.price;

      if (market.closed && market.resolvedOutcome) {
        // Market resolved - calculate final P&L
        const finalPrice = trade.outcome === market.resolvedOutcome ? 1.0 : 0.0;
        pnl = (finalPrice - trade.price) * trade.size;
        pnlType = "final";
        currentPrice = finalPrice;
      } else if (position && position.status === "open") {
        // Position still open - calculate unrealized P&L
        currentPrice = this.getCurrentPrice(market, trade.outcome);
        pnl = (currentPrice - trade.price) * trade.size;
        pnlType = "unrealized";
      } else {
        // Position closed - calculate realized P&L
        // For now, use current market price as approximation
        currentPrice = this.getCurrentPrice(market, trade.outcome);
        pnl = (currentPrice - trade.price) * trade.size;
        pnlType = "realized";
      }

      const pnlStatus: "profit" | "loss" | "breakeven" =
        pnl > 0 ? "profit" : pnl < 0 ? "loss" : "breakeven";

      return {
        ...trade,
        pnl,
        pnlType,
        pnlStatus,
        currentPrice,
        marketResolved: market.closed,
        winningOutcome: market.resolvedOutcome,
      };
    } catch (error) {
      console.error("Error enriching trade with P&L:", error);
      // Return trade with zero P&L on error
      return {
        ...trade,
        pnl: 0,
        pnlType: "unrealized",
        pnlStatus: "breakeven",
      };
    }
  }

  /**
   * Enrich multiple trades with P&L
   */
  async enrichTradesWithPnl(
    trades: PolymarketTrade[],
    userId: string
  ): Promise<TradeWithPnl[]> {
    return Promise.all(
      trades.map((trade) => this.enrichTradeWithPnl(trade, userId))
    );
  }

  /**
   * Calculate total P&L for a user
   */
  async calculateTotalPnl(
    trades: PolymarketTrade[],
    userId: string
  ): Promise<{
    totalPnl: number;
    unrealizedPnl: number;
    realizedPnl: number;
    totalInvested: number;
    roi: number; // Return on Investment percentage
  }> {
    const tradesWithPnl = await this.enrichTradesWithPnl(trades, userId);

    const unrealizedPnl = tradesWithPnl
      .filter((t) => t.pnlType === "unrealized")
      .reduce((sum, t) => sum + t.pnl, 0);

    const realizedPnl = tradesWithPnl
      .filter((t) => t.pnlType === "realized" || t.pnlType === "final")
      .reduce((sum, t) => sum + t.pnl, 0);

    const totalPnl = unrealizedPnl + realizedPnl;

    const totalInvested = trades.reduce(
      (sum, t) => sum + (t.side === "BUY" ? t.size * t.price : 0),
      0
    );

    const roi = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

    return {
      totalPnl,
      unrealizedPnl,
      realizedPnl,
      totalInvested,
      roi,
    };
  }

  /**
   * Get market data from Polymarket Gamma API
   */
  private async getMarketData(slug: string): Promise<MarketData> {
    // Check cache first
    const cached = this.marketCache.get(slug);
    if (cached && Date.now() - cached.timestamp < this.cacheDuration) {
      return cached.data;
    }

    try {
      const response = await axios.get(
        `https://gamma-api.polymarket.com/markets/${slug}`,
        { timeout: 5000 }
      );

      const data: MarketData = {
        slug: response.data.slug,
        closed: response.data.closed || false,
        resolvedOutcome: response.data.resolvedOutcome,
        tokens: response.data.tokens || [],
      };

      // Cache the result
      this.marketCache.set(slug, { data, timestamp: Date.now() });

      return data;
    } catch (error) {
      console.error(`Error fetching market data for ${slug}:`, error);
      
      // Return default data on error
      return {
        slug,
        closed: false,
        tokens: [],
      };
    }
  }

  /**
   * Get current price for a specific outcome
   */
  private getCurrentPrice(market: MarketData, outcome: string): number {
    const token = market.tokens.find((t) => t.outcome === outcome);
    return token?.price || 0;
  }

  /**
   * Update all positions with current market prices
   */
  async updateAllPositionPrices(userId: string): Promise<void> {
    const positions = positionTracker.getPositions(userId);

    for (const position of positions) {
      if (position.status !== "open") {
        continue;
      }

      try {
        const market = await this.getMarketData(position.marketSlug);
        const currentPrice = this.getCurrentPrice(market, position.outcome);

        if (currentPrice > 0) {
          await positionTracker.updatePositionPrice(
            userId,
            position.conditionId,
            position.outcome,
            currentPrice
          );
        }

        // Check if market resolved
        if (market.closed && market.resolvedOutcome) {
          positionTracker.resolvePosition(
            userId,
            position.conditionId,
            position.outcome,
            market.resolvedOutcome
          );
        }
      } catch (error) {
        console.error(`Error updating position ${position.marketTitle}:`, error);
      }
    }
  }

  /**
   * Clear market cache (for testing)
   */
  clearCache(): void {
    this.marketCache.clear();
  }
}

// Singleton instance
export const pnlCalculator = new PnlCalculator();

