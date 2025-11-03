// Copy Trading Service
// This service manages the copy trading logic, including polling for new trades
// and executing copy trades

import { PolymarketAPI } from "./api";
import type { CopyTradeConfig, CopyTradeExecution, PolymarketTrade } from "./types";
import { positionTracker } from "./position-tracker";

export class CopyTradingService {
  private pollingIntervals: Map<string, NodeJS.Timeout> = new Map();
  private copyTradeConfigs: Map<string, CopyTradeConfig> = new Map();
  private onNewTradeCallbacks: Map<string, (execution: CopyTradeExecution) => void> = new Map();

  /**
   * Start copy trading a specific trader
   * @param config - Copy trade configuration
   * @param onNewTrade - Callback function when a new trade is detected
   */
  startCopyTrading(
    config: CopyTradeConfig,
    onNewTrade: (execution: CopyTradeExecution) => void
  ): void {
    const key = `${config.userAddress}-${config.traderAddress}`;

    // Store the config and callback
    this.copyTradeConfigs.set(key, config);
    this.onNewTradeCallbacks.set(key, onNewTrade);

    // Clear any existing interval for this config
    this.stopCopyTrading(config.userAddress, config.traderAddress);

    // Start polling every second
    const interval = setInterval(async () => {
      await this.checkForNewTrades(config);
    }, 1000); // Poll every 1 second

    this.pollingIntervals.set(key, interval);

    console.log(`Started copy trading ${config.traderAddress} for user ${config.userAddress}`);
  }

  /**
   * Stop copy trading a specific trader
   */
  stopCopyTrading(userAddress: string, traderAddress: string): void {
    const key = `${userAddress}-${traderAddress}`;
    const interval = this.pollingIntervals.get(key);

    if (interval) {
      clearInterval(interval);
      this.pollingIntervals.delete(key);
      this.copyTradeConfigs.delete(key);
      this.onNewTradeCallbacks.delete(key);
      console.log(`Stopped copy trading ${traderAddress} for user ${userAddress}`);
    }
  }

  /**
   * Check for new trades from the trader being copied
   */
  private async checkForNewTrades(config: CopyTradeConfig): Promise<void> {
    try {
      const key = `${config.userAddress}-${config.traderAddress}`;

      // Fetch new trades since the last processed timestamp
      const newTrades = await PolymarketAPI.getNewTrades(
        config.traderAddress,
        config.lastProcessedTimestamp
      );

      if (newTrades.length === 0) {
        return; // No new trades
      }

      // Process each new trade
      for (const trade of newTrades) {
        const execution = await this.executeCopyTrade(trade, config);

        // Call the callback with the execution result
        const callback = this.onNewTradeCallbacks.get(key);
        if (callback) {
          callback(execution);
        }

        // Update the last processed timestamp
        config.lastProcessedTimestamp = trade.timestamp;
        this.copyTradeConfigs.set(key, config);
      }
    } catch (error) {
      console.error("Error checking for new trades:", error);
    }
  }

  /**
   * Execute a copy trade based on the original trade and config
   */
  private async executeCopyTrade(
    originalTrade: PolymarketTrade,
    config: CopyTradeConfig
  ): Promise<CopyTradeExecution> {
    const execution: CopyTradeExecution = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      originalTrade,
      copyTradeConfig: config,
      executedSize: 0,
      executedPrice: originalTrade.price,
      executedAt: Date.now(),
      status: "pending",
    };

    try {
      // Calculate the size to copy based on the copy ratio and budget
      const originalTradeValue = originalTrade.size * originalTrade.price;
      const copyTradeValue = originalTradeValue * config.copyRatio;

      // Check if we have enough budget
      if (copyTradeValue > config.budget) {
        execution.status = "failed";
        execution.error = "Insufficient budget for copy trade";
        return execution;
      }

      // Calculate the size to buy/sell
      execution.executedSize = copyTradeValue / originalTrade.price;

      // Apply risk cap: follower cannot exceed master's stake size
      const maxSize = originalTrade.size;
      if (execution.executedSize > maxSize) {
        execution.executedSize = maxSize;
        console.log(`Risk cap applied: reduced size from ${copyTradeValue / originalTrade.price} to ${maxSize}`);
      }

      // Get token ID (could be asset_id or asset)
      const tokenId = originalTrade.asset_id || originalTrade.asset;

      if (!tokenId) {
        execution.status = "failed";
        execution.error = "Trade data missing token ID";
        console.error("Trade missing token ID:", originalTrade);
        return execution;
      }

      // Use the original price directly - let Polymarket CLOB API handle validation
      execution.executedPrice = originalTrade.price;

      // Execute the trade on Polymarket via API
      if (config.l2ApiKey && config.funderAddress) {
        try {
          // Call the order API to place the trade
          const response = await fetch("/api/polymarket/order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userAddress: config.userAddress,
              // In production, retrieve encrypted private key from secure storage
              privateKey: process.env.USER_PRIVATE_KEY, // Placeholder
              tokenId: tokenId,
              side: originalTrade.side,
              size: execution.executedSize,
              price: originalTrade.price,
              orderType: "limit",
            }),
          });

          const result = await response.json();

          if (result.success) {
            execution.status = "executed";
            execution.orderId = result.orderId;
            console.log(`✅ Trade executed on Polymarket: Order ID ${result.orderId}`);

            // Update position tracker
            positionTracker.updatePositionFromTrade(config.userAddress, originalTrade);
          } else {
            execution.status = "failed";
            execution.error = result.error || "Failed to execute order";
            console.error(`❌ Trade execution failed: ${result.error}`);
          }
        } catch (tradeError) {
          execution.status = "failed";
          execution.error = tradeError instanceof Error ? tradeError.message : "Trade execution failed";
          console.error("Error executing trade on Polymarket:", tradeError);
        }
      } else {
        // No L2 keys - simulate execution for testing
        execution.status = "executed";
        execution.orderId = `sim_${Date.now()}`;
        console.log("⚠️ No L2 API keys - simulating trade execution");
      }

      console.log(`Copy trade executed:`, {
        trader: config.traderAddress,
        user: config.userAddress,
        market: originalTrade.title,
        side: originalTrade.side,
        size: execution.executedSize,
        price: execution.executedPrice,
      });

      return execution;
    } catch (error) {
      execution.status = "failed";
      execution.error = error instanceof Error ? error.message : "Unknown error";
      console.error("Error executing copy trade:", error);
      return execution;
    }
  }

  /**
   * Get all active copy trade configurations
   */
  getActiveCopyTrades(): CopyTradeConfig[] {
    return Array.from(this.copyTradeConfigs.values());
  }

  /**
   * Update a copy trade configuration
   */
  updateCopyTradeConfig(
    userAddress: string,
    traderAddress: string,
    updates: Partial<CopyTradeConfig>
  ): void {
    const key = `${userAddress}-${traderAddress}`;
    const config = this.copyTradeConfigs.get(key);

    if (config) {
      const updatedConfig = { ...config, ...updates };
      this.copyTradeConfigs.set(key, updatedConfig);
    }
  }

  /**
   * Stop all copy trading for a user
   */
  stopAllCopyTrading(userAddress: string): void {
    const keys = Array.from(this.copyTradeConfigs.keys()).filter((key) =>
      key.startsWith(userAddress)
    );

    for (const key of keys) {
      const config = this.copyTradeConfigs.get(key);
      if (config) {
        this.stopCopyTrading(config.userAddress, config.traderAddress);
      }
    }
  }

  /**
   * Execute an order on Polymarket using the user's API key
   * This places the trade on the user's Polymarket account (custodied funds)
   */
  private async executePolymarketOrder(params: {
    apiKey: string;
    tokenId: string;
    size: number;
    side: string;
    price: number;
  }): Promise<{ success: boolean; orderId?: string; error?: string }> {
    try {
      // Call Polymarket CLOB API to place order
      // Note: This requires the user's Polymarket API credentials
      const response = await fetch("https://clob.polymarket.com/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${params.apiKey}`,
        },
        body: JSON.stringify({
          token_id: params.tokenId,
          size: params.size.toString(),
          side: params.side.toUpperCase(),
          price: params.price.toString(),
          type: "MARKET", // Market order for instant execution
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error };
      }

      const data = await response.json();
      return { success: true, orderId: data.orderID };
    } catch (error) {
      console.error("Error calling Polymarket API:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}

// Singleton instance
export const copyTradingService = new CopyTradingService();

