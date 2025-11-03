// Gamma Markets API Client
// Fetches market metadata including tick sizes, negRisk flags, and market info

import axios from "axios";

const GAMMA_API_URL = "https://gamma-api.polymarket.com";
const CACHE_TTL = 60000; // 1 minute cache

export interface GammaMarket {
  slug: string;
  question: string;
  description: string;
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  featured: boolean;
  restricted: boolean;
  liquidity: number;
  volume: number;
  volume24hr: number;
  startDate: string;
  endDate: string;
  image: string;
  icon: string;
  tags: string[];
  outcomes: string[];
  outcomePrices: string[];
  clobTokenIds: string[];
  conditionId: string;
  questionId: string;
  enableOrderBook: boolean;
  orderPriceMinTickSize: number; // Minimum tick size for prices
  orderMinSize: number; // Minimum order size
  negRisk: boolean; // Whether this is a negRisk market (requires paired orders)
  acceptingOrders: boolean;
  acceptingOrderTimestamp: string;
  resolvedOutcome?: string;
  rewardsMinSize?: number;
  rewardsMaxSpread?: number;
}

export interface MarketTickInfo {
  tokenId: string;
  minTickSize: number;
  minOrderSize: number;
  negRisk: boolean;
}

/**
 * Gamma Markets API Service
 * Provides market metadata for order validation
 */
export class GammaMarketsAPI {
  private marketCache: Map<string, { data: GammaMarket; timestamp: number }> = new Map();
  private tickInfoCache: Map<string, { data: MarketTickInfo; timestamp: number }> = new Map();

  /**
   * Get market by slug
   * @param slug - Market slug (e.g., "will-trump-win-2024")
   */
  async getMarket(slug: string): Promise<GammaMarket | null> {
    // Check cache
    const cached = this.marketCache.get(slug);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data;
    }

    try {
      const response = await axios.get<GammaMarket>(`${GAMMA_API_URL}/markets/${slug}`, {
        timeout: 5000,
      });

      const market = response.data;

      // Cache the result
      this.marketCache.set(slug, { data: market, timestamp: Date.now() });

      return market;
    } catch (error) {
      console.error(`Error fetching market ${slug}:`, error);
      return null;
    }
  }

  /**
   * Get market by condition ID
   * @param conditionId - Condition ID (0x-prefixed)
   */
  async getMarketByConditionId(conditionId: string): Promise<GammaMarket | null> {
    try {
      const response = await axios.get<GammaMarket[]>(`${GAMMA_API_URL}/markets`, {
        params: {
          condition_id: conditionId,
          closed: false,
        },
        timeout: 5000,
      });

      if (response.data.length === 0) {
        return null;
      }

      const market = response.data[0];

      // Cache the result
      this.marketCache.set(market.slug, { data: market, timestamp: Date.now() });

      return market;
    } catch (error) {
      console.error(`Error fetching market by condition ID ${conditionId}:`, error);
      return null;
    }
  }

  /**
   * Get tick size and order constraints for a token
   * @param tokenId - CLOB token ID
   */
  async getTickInfo(tokenId: string): Promise<MarketTickInfo | null> {
    // Check cache
    const cached = this.tickInfoCache.get(tokenId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data;
    }

    try {
      // Fetch all markets and find the one with this token ID
      const response = await axios.get<GammaMarket[]>(`${GAMMA_API_URL}/markets`, {
        params: {
          closed: false,
          limit: 100,
        },
        timeout: 5000,
      });

      const market = response.data.find((m) => m.clobTokenIds.includes(tokenId));

      if (!market) {
        console.warn(`Market not found for token ID: ${tokenId}`);
        return null;
      }

      const tickInfo: MarketTickInfo = {
        tokenId,
        minTickSize: market.orderPriceMinTickSize,
        minOrderSize: market.orderMinSize,
        negRisk: market.negRisk,
      };

      // Cache the result
      this.tickInfoCache.set(tokenId, { data: tickInfo, timestamp: Date.now() });

      return tickInfo;
    } catch (error) {
      console.error(`Error fetching tick info for token ${tokenId}:`, error);
      return null;
    }
  }

  /**
   * Get active markets by tag
   * @param tag - Market tag (e.g., "politics", "sports", "crypto")
   * @param limit - Number of markets to fetch
   */
  async getMarketsByTag(tag: string, limit: number = 20): Promise<GammaMarket[]> {
    try {
      const response = await axios.get<GammaMarket[]>(`${GAMMA_API_URL}/markets`, {
        params: {
          tag,
          closed: false,
          active: true,
          limit,
        },
        timeout: 5000,
      });

      return response.data;
    } catch (error) {
      console.error(`Error fetching markets by tag ${tag}:`, error);
      return [];
    }
  }

  /**
   * Get all active markets
   * @param limit - Number of markets to fetch
   * @param offset - Pagination offset
   */
  async getActiveMarkets(limit: number = 50, offset: number = 0): Promise<GammaMarket[]> {
    try {
      const response = await axios.get<GammaMarket[]>(`${GAMMA_API_URL}/markets`, {
        params: {
          closed: false,
          active: true,
          limit,
          offset,
        },
        timeout: 5000,
      });

      return response.data;
    } catch (error) {
      console.error("Error fetching active markets:", error);
      return [];
    }
  }

  /**
   * Validate order size against tick size
   * @param price - Order price (0-1 range)
   * @param tickSize - Minimum tick size
   * @returns Validated price snapped to tick size
   */
  validatePrice(price: number, tickSize: number): number {
    // Round to nearest tick
    const ticks = Math.round(price / tickSize);
    return ticks * tickSize;
  }

  /**
   * Validate order size against minimum
   * @param size - Order size
   * @param minSize - Minimum order size
   * @returns Whether size is valid
   */
  validateSize(size: number, minSize: number): boolean {
    return size >= minSize;
  }

  /**
   * Check if market requires negRisk handling (paired orders)
   * @param tokenId - CLOB token ID
   */
  async requiresNegRisk(tokenId: string): Promise<boolean> {
    const tickInfo = await this.getTickInfo(tokenId);
    return tickInfo?.negRisk || false;
  }

  /**
   * Clear cache (useful for testing or forcing refresh)
   */
  clearCache(): void {
    this.marketCache.clear();
    this.tickInfoCache.clear();
  }
}

// Singleton instance
export const gammaMarketsAPI = new GammaMarketsAPI();

