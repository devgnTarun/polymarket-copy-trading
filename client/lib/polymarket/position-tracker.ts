// Position Tracker - Tracks user positions and calculates P&L
// Uses browser localStorage for persistence

import type { PolymarketTrade } from "./types";

export interface Position {
  userId: string;
  marketId: string;
  conditionId: string;
  marketTitle: string;
  marketSlug: string;
  outcome: string;
  shares: number; // Current shares held
  avgEntryPrice: number; // Average price paid per share
  totalCost: number; // Total amount invested
  unrealizedPnl: number; // Current profit/loss (updated with market price)
  currentPrice: number; // Latest market price
  lastUpdated: number; // Timestamp of last update
  status: "open" | "closed" | "resolved";
}

export interface PositionSummary {
  totalPositions: number;
  totalInvested: number;
  totalUnrealizedPnl: number;
  totalRealizedPnl: number;
  positions: Position[];
}

export class PositionTracker {
  private storageKey = "zeitgeist_positions";

  /**
   * Get all positions for a user
   */
  getPositions(userId: string): Position[] {
    const allPositions = this.loadPositions();
    return allPositions.filter((p) => p.userId === userId);
  }

  /**
   * Get a specific position
   */
  getPosition(userId: string, conditionId: string, outcome: string): Position | null {
    const positions = this.getPositions(userId);
    return positions.find(
      (p) => p.conditionId === conditionId && p.outcome === outcome
    ) || null;
  }

  /**
   * Update position based on a trade
   */
  updatePositionFromTrade(userId: string, trade: PolymarketTrade): Position {
    const key = `${trade.conditionId}-${trade.outcome}`;
    let position = this.getPosition(userId, trade.conditionId, trade.outcome);

    if (!position) {
      // Create new position
      position = {
        userId,
        marketId: trade.asset,
        conditionId: trade.conditionId,
        marketTitle: trade.title,
        marketSlug: trade.slug,
        outcome: trade.outcome,
        shares: 0,
        avgEntryPrice: 0,
        totalCost: 0,
        unrealizedPnl: 0,
        currentPrice: trade.price,
        lastUpdated: Date.now(),
        status: "open",
      };
    }

    if (trade.side === "BUY") {
      // Add to position
      const newShares = position.shares + trade.size;
      const newCost = position.totalCost + (trade.size * trade.price);
      
      position.shares = newShares;
      position.totalCost = newCost;
      position.avgEntryPrice = newCost / newShares;
      position.currentPrice = trade.price;
      position.lastUpdated = Date.now();
      
      // Calculate unrealized P&L
      position.unrealizedPnl = (position.currentPrice - position.avgEntryPrice) * position.shares;
    } else if (trade.side === "SELL") {
      // Remove from position
      position.shares -= trade.size;
      position.currentPrice = trade.price;
      position.lastUpdated = Date.now();
      
      // If position is fully closed, mark as closed
      if (position.shares <= 0) {
        position.status = "closed";
        position.shares = 0;
        position.unrealizedPnl = 0;
      } else {
        // Recalculate unrealized P&L for remaining shares
        position.unrealizedPnl = (position.currentPrice - position.avgEntryPrice) * position.shares;
      }
    }

    this.savePosition(position);
    return position;
  }

  /**
   * Update position with current market price
   */
  async updatePositionPrice(
    userId: string,
    conditionId: string,
    outcome: string,
    currentPrice: number
  ): Promise<Position | null> {
    const position = this.getPosition(userId, conditionId, outcome);
    if (!position || position.status !== "open") {
      return null;
    }

    position.currentPrice = currentPrice;
    position.unrealizedPnl = (currentPrice - position.avgEntryPrice) * position.shares;
    position.lastUpdated = Date.now();

    this.savePosition(position);
    return position;
  }

  /**
   * Mark position as resolved and calculate final P&L
   */
  resolvePosition(
    userId: string,
    conditionId: string,
    outcome: string,
    winningOutcome: string
  ): Position | null {
    const position = this.getPosition(userId, conditionId, outcome);
    if (!position) {
      return null;
    }

    position.status = "resolved";
    
    // Calculate final P&L
    const finalPrice = position.outcome === winningOutcome ? 1.0 : 0.0;
    position.currentPrice = finalPrice;
    position.unrealizedPnl = (finalPrice - position.avgEntryPrice) * position.shares;
    position.lastUpdated = Date.now();

    this.savePosition(position);
    return position;
  }

  /**
   * Get position summary for a user
   */
  getPositionSummary(userId: string): PositionSummary {
    const positions = this.getPositions(userId);
    
    const openPositions = positions.filter((p) => p.status === "open");
    const closedPositions = positions.filter((p) => p.status === "closed");
    const resolvedPositions = positions.filter((p) => p.status === "resolved");

    const totalInvested = openPositions.reduce((sum, p) => sum + p.totalCost, 0);
    const totalUnrealizedPnl = openPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
    const totalRealizedPnl = resolvedPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0);

    return {
      totalPositions: openPositions.length,
      totalInvested,
      totalUnrealizedPnl,
      totalRealizedPnl,
      positions: openPositions,
    };
  }

  /**
   * Build positions from trade history
   */
  buildPositionsFromTrades(userId: string, trades: PolymarketTrade[]): Position[] {
    // Clear existing positions for this user
    this.clearUserPositions(userId);

    // Sort trades by timestamp (oldest first)
    const sortedTrades = [...trades].sort((a, b) => a.timestamp - b.timestamp);

    // Process each trade
    for (const trade of sortedTrades) {
      this.updatePositionFromTrade(userId, trade);
    }

    return this.getPositions(userId);
  }

  /**
   * Clear all positions for a user
   */
  clearUserPositions(userId: string): void {
    const allPositions = this.loadPositions();
    const otherPositions = allPositions.filter((p) => p.userId !== userId);
    this.savePositions(otherPositions);
  }

  /**
   * Clear all positions (for testing)
   */
  clearAllPositions(): void {
    if (typeof window !== "undefined") {
      localStorage.removeItem(this.storageKey);
    }
  }

  // Private methods for localStorage operations

  private loadPositions(): Position[] {
    if (typeof window === "undefined") {
      return [];
    }

    try {
      const data = localStorage.getItem(this.storageKey);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error("Error loading positions from localStorage:", error);
      return [];
    }
  }

  private savePositions(positions: Position[]): void {
    if (typeof window === "undefined") {
      return;
    }

    try {
      localStorage.setItem(this.storageKey, JSON.stringify(positions));
    } catch (error) {
      console.error("Error saving positions to localStorage:", error);
    }
  }

  private savePosition(position: Position): void {
    const allPositions = this.loadPositions();
    
    // Find and update existing position or add new one
    const index = allPositions.findIndex(
      (p) =>
        p.userId === position.userId &&
        p.conditionId === position.conditionId &&
        p.outcome === position.outcome
    );

    if (index >= 0) {
      allPositions[index] = position;
    } else {
      allPositions.push(position);
    }

    this.savePositions(allPositions);
  }
}

// Singleton instance
export const positionTracker = new PositionTracker();

