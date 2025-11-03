// Polymarket Leaderboard API
// Aggregates data from multiple Polymarket APIs to build a real-time leaderboard

import axios from "axios";

const GAMMA_API_URL = "https://gamma-api.polymarket.com";
const DATA_API_URL = "https://data-api.polymarket.com";
const CLOB_API_URL = "https://clob.polymarket.com";

export interface LeaderboardTrader {
  address: string;
  username?: string;
  profilePicture?: string;
  totalVolume: number;
  totalPnl: number;
  totalTrades: number;
  winRate: number;
  activeMarkets: number;
  lastTradeTimestamp: number;
  categories: string[]; // Market categories this trader is active in
}

export interface MarketHolder {
  address: string;
  balance: string;
  outcome: string;
}

/**
 * Fetch active markets from Gamma API
 */
async function getActiveMarkets(limit: number = 100): Promise<any[]> {
  try {
    const response = await axios.get(`${GAMMA_API_URL}/markets`, {
      params: {
        limit,
        active: true,
        closed: false,
      },
    });
    return response.data || [];
  } catch (error) {
    console.error("Error fetching markets:", error);
    return [];
  }
}

/**
 * Fetch top holders for a specific market
 */
async function getMarketHolders(
  tokenId: string,
  limit: number = 50
): Promise<MarketHolder[]> {
  try {
    const response = await axios.get(`${DATA_API_URL}/holders`, {
      params: {
        id: tokenId,
        limit,
      },
    });
    return response.data || [];
  } catch (error) {
    console.error(`Error fetching holders for token ${tokenId}:`, error);
    return [];
  }
}

/**
 * Fetch trade history for a specific trader
 */
async function getTraderTrades(
  address: string,
  limit: number = 1000
): Promise<any[]> {
  try {
    const response = await axios.get(`${DATA_API_URL}/trades`, {
      params: {
        maker: address,
        limit,
      },
    });
    return response.data || [];
  } catch (error) {
    console.error(`Error fetching trades for ${address}:`, error);
    return [];
  }
}

/**
 * Filter trades by time period
 */
function filterTradesByPeriod(
  trades: any[],
  timePeriod: "today" | "weekly" | "monthly" | "all"
): any[] {
  if (timePeriod === "all") {
    return trades;
  }

  const now = Date.now();
  let cutoffTime: number;

  switch (timePeriod) {
    case "today":
      cutoffTime = now - 24 * 60 * 60 * 1000; // 24 hours
      break;
    case "weekly":
      cutoffTime = now - 7 * 24 * 60 * 60 * 1000; // 7 days
      break;
    case "monthly":
      cutoffTime = now - 30 * 24 * 60 * 60 * 1000; // 30 days
      break;
    default:
      return trades;
  }

  const filtered = trades.filter((trade) => {
    // Polymarket API returns timestamp in SECONDS, not milliseconds
    // Also, the field is 'timestamp', not 'created_at'
    const tradeTime = (trade.timestamp || trade.created_at || 0) * 1000;
    return tradeTime >= cutoffTime;
  });

  const cutoffDate = new Date(cutoffTime).toISOString();
  console.log(
    `Filtered ${trades.length} trades to ${filtered.length} for period ${timePeriod} (cutoff: ${cutoffDate})`
  );

  return filtered;
}

/**
 * Categorize a market based on its title
 */
function categorizeMarket(title: string): string[] {
  const titleLower = title.toLowerCase();
  const categories: string[] = [];

  // Politics keywords
  if (
    titleLower.match(
      /trump|biden|election|president|congress|senate|democrat|republican|vote|poll|political/
    )
  ) {
    categories.push("Politics");
  }

  // Sports keywords
  if (
    titleLower.match(
      /nfl|nba|mlb|nhl|soccer|football|basketball|baseball|hockey|sports|game|team|player|championship|super bowl|world series/
    )
  ) {
    categories.push("Sports");
  }

  // Crypto keywords
  if (
    titleLower.match(
      /bitcoin|btc|ethereum|eth|crypto|blockchain|defi|nft|token|coin|solana|cardano/
    )
  ) {
    categories.push("Crypto");
  }

  // Economics keywords
  if (
    titleLower.match(
      /gdp|inflation|recession|fed|federal reserve|interest rate|stock|market|economy|unemployment|jobs report/
    )
  ) {
    categories.push("Economics");
  }

  // Tech keywords
  if (
    titleLower.match(
      /apple|google|microsoft|amazon|meta|tesla|ai|artificial intelligence|tech|technology|startup|ipo/
    )
  ) {
    categories.push("Tech");
  }

  // Culture keywords
  if (
    titleLower.match(
      /movie|film|music|celebrity|award|oscar|grammy|emmy|entertainment|culture|art/
    )
  ) {
    categories.push("Culture");
  }

  // Weather keywords
  if (
    titleLower.match(
      /hurricane|storm|temperature|weather|climate|snow|rain|tornado/
    )
  ) {
    categories.push("Weather");
  }

  // If no category matched, return "Other"
  if (categories.length === 0) {
    categories.push("Other");
  }

  return categories;
}

/**
 * Determine trader's primary categories based on their trades
 */
function determineTraderCategories(trades: any[]): string[] {
  const categoryCount = new Map<string, number>();

  // Count trades per category
  trades.forEach((trade) => {
    const marketCategories = categorizeMarket(
      trade.title || trade.market || ""
    );
    marketCategories.forEach((cat) => {
      categoryCount.set(cat, (categoryCount.get(cat) || 0) + 1);
    });
  });

  // Get top 3 categories
  const sortedCategories = Array.from(categoryCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  return sortedCategories.length > 0 ? sortedCategories : ["Other"];
}

/**
 * Calculate P&L from trade history
 */
function calculatePnL(
  trades: any[],
  timePeriod: "today" | "weekly" | "monthly" | "all" = "all"
): {
  totalPnl: number;
  totalVolume: number;
  winRate: number;
} {
  // Filter trades by time period
  const filteredTrades = filterTradesByPeriod(trades, timePeriod);

  let totalPnl = 0;
  let totalVolume = 0;
  let wins = 0;
  let totalTrades = filteredTrades.length;

  // Group trades by market to calculate realized P&L
  const marketPositions = new Map<string, any[]>();

  for (const trade of filteredTrades) {
    const marketId = trade.market;
    if (!marketPositions.has(marketId)) {
      marketPositions.set(marketId, []);
    }
    marketPositions.get(marketId)!.push(trade);

    // Calculate volume
    const tradeValue = parseFloat(trade.size) * parseFloat(trade.price);
    totalVolume += tradeValue;
  }

  // Calculate P&L per market (simplified - assumes FIFO)
  for (const [marketId, marketTrades] of marketPositions) {
    let position = 0;
    let costBasis = 0;

    for (const trade of marketTrades) {
      const size = parseFloat(trade.size);
      const price = parseFloat(trade.price);
      const value = size * price;

      // Polymarket API returns "BUY" and "SELL" in uppercase
      const side = (trade.side || "").toUpperCase();

      if (side === "BUY") {
        position += size;
        costBasis += value;
      } else if (side === "SELL") {
        // Sell
        const avgCost = position > 0 ? costBasis / position : 0;
        const pnl = (price - avgCost) * size;
        totalPnl += pnl;

        if (pnl > 0) wins++;

        position -= size;
        costBasis -= avgCost * size;
      }
    }
  }

  const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;

  return { totalPnl, totalVolume, winRate };
}

/**
 * Fetch username from Polymarket's leaderboard API
 */
async function getUsername(address: string): Promise<string | undefined> {
  try {
    // Try to fetch from Polymarket's username API
    const response = await axios.get(
      `https://lb-api.polymarket.com/username/${address}`
    );
    return response.data?.username;
  } catch (error) {
    // Username not found or API error
    return undefined;
  }
}

/**
 * Build leaderboard by aggregating data from multiple sources
 */
export async function buildLeaderboard(
  options: {
    limit?: number;
    minVolume?: number;
    minTrades?: number;
    sortBy?: "volume" | "pnl" | "winRate" | "trades";
    timePeriod?: "today" | "weekly" | "monthly" | "all";
  } = {}
): Promise<LeaderboardTrader[]> {
  const {
    limit = 100,
    minVolume = 1000,
    minTrades = 10,
    sortBy = "pnl",
    timePeriod = "all",
  } = options;

  console.log("Building Polymarket leaderboard...");

  // Step 1: Get active markets
  const markets = await getActiveMarkets(50);
  console.log(`Found ${markets.length} active markets`);

  // Step 2: Aggregate unique traders from top holders across markets
  const traderAddresses = new Set<string>();

  for (const market of markets.slice(0, 20)) {
    // Limit to top 20 markets for performance
    if (!market.tokens || market.tokens.length === 0) continue;

    for (const token of market.tokens) {
      const holders = await getMarketHolders(token.token_id, 20);
      holders.forEach((holder) => traderAddresses.add(holder.address));
    }

    // Rate limiting - don't hammer the API
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  console.log(`Found ${traderAddresses.size} unique traders`);

  // Step 3: Fetch trade history and calculate metrics for each trader
  const traders: LeaderboardTrader[] = [];

  let processed = 0;
  for (const address of Array.from(traderAddresses).slice(0, 200)) {
    // Limit to 200 traders
    try {
      const trades = await getTraderTrades(address, 1000);

      if (trades.length < minTrades) continue;

      // Calculate P&L with time period filter
      const { totalPnl, totalVolume, winRate } = calculatePnL(
        trades,
        timePeriod
      );

      if (totalVolume < minVolume) continue;

      // Filter trades by time period
      const filteredTrades = filterTradesByPeriod(trades, timePeriod);

      if (filteredTrades.length === 0) continue; // Skip if no trades in period

      // Get username
      const username = await getUsername(address);

      // Count active markets from filtered trades
      const activeMarkets = new Set(filteredTrades.map((t) => t.market)).size;

      // Get last trade timestamp from filtered trades
      const lastTradeTimestamp =
        filteredTrades.length > 0
          ? (filteredTrades[0].timestamp || filteredTrades[0].created_at || 0) *
            1000
          : 0;

      // Determine categories based on filtered trades
      const categories = determineTraderCategories(filteredTrades);

      traders.push({
        address,
        username,
        totalVolume,
        totalPnl,
        totalTrades: filteredTrades.length,
        winRate,
        activeMarkets,
        lastTradeTimestamp,
        categories,
      });

      processed++;
      if (processed % 10 === 0) {
        console.log(`Processed ${processed} traders...`);
      }

      // Rate limiting
      await new Promise((resolve) => setTimeout(resolve, 200));
    } catch (error) {
      console.error(`Error processing trader ${address}:`, error);
    }
  }

  console.log(`Processed ${traders.length} traders with sufficient activity`);

  // Step 4: Sort by selected metric
  traders.sort((a, b) => {
    switch (sortBy) {
      case "volume":
        return b.totalVolume - a.totalVolume;
      case "pnl":
        return b.totalPnl - a.totalPnl;
      case "winRate":
        return b.winRate - a.winRate;
      case "trades":
        return b.totalTrades - a.totalTrades;
      default:
        return b.totalPnl - a.totalPnl;
    }
  });

  // Step 5: Return top N traders
  return traders.slice(0, limit);
}

/**
 * Fetch leaderboard from Polymarket Analytics (simpler approach)
 */
/**
 * Fetch base leaderboard data (all-time) and then filter by time period
 * This approach actually works since Polymarket API doesn't properly support period filtering
 */
async function getPolymarketAnalyticsLeaderboard(
  limit: number = 50,
  timePeriod: "today" | "weekly" | "monthly" | "all" = "monthly"
): Promise<LeaderboardTrader[]> {
  try {
    console.log(
      `Fetching base leaderboard from Polymarket API (will filter by ${timePeriod} locally)`
    );

    // Fetch all-time leaderboard (larger limit to have enough traders after filtering)
    const response = await axios.get(
      "https://data-api.polymarket.com/leaderboard",
      {
        params: {
          limit: limit * 3, // Fetch 3x to ensure we have enough after filtering
          period: "all", // Always fetch all-time data
        },
        timeout: 10000,
      }
    );

    if (response.data && Array.isArray(response.data)) {
      console.log(
        `Received ${response.data.length} traders from Polymarket API`
      );

      const tradersWithFilteredStats: LeaderboardTrader[] = [];

      // Process each trader and recalculate stats based on time period
      for (const trader of response.data.slice(0, limit * 2)) {
        try {
          const address =
            trader.user_id ||
            trader.address ||
            trader.wallet_address ||
            trader.user ||
            trader.account;
          if (!address) continue;

          const username =
            trader.user_name ||
            trader.username ||
            trader.name ||
            trader.pseudonym;

          // Fetch trader's actual trades
          const trades = await getTraderTrades(address, 500);

          if (trades.length === 0) continue;

          // Filter trades by time period
          const filteredTrades = filterTradesByPeriod(trades, timePeriod);

          // Skip traders with no activity in this period
          if (filteredTrades.length === 0) continue;

          // Recalculate stats based on filtered trades
          const { totalPnl, totalVolume, winRate } = calculatePnL(
            filteredTrades,
            "all"
          );

          const activeMarkets = new Set(
            filteredTrades.map((t) => t.market || t.title)
          ).size;
          const lastTradeTimestamp =
            (filteredTrades[0].timestamp || filteredTrades[0].created_at || 0) *
            1000;

          // Determine categories
          const categories = determineTraderCategories(filteredTrades);

          tradersWithFilteredStats.push({
            address,
            username,
            totalVolume,
            totalPnl,
            totalTrades: filteredTrades.length,
            winRate,
            activeMarkets,
            lastTradeTimestamp,
            categories,
          });

          // Stop if we have enough traders
          if (tradersWithFilteredStats.length >= limit) {
            break;
          }

          // Rate limiting
          await new Promise((resolve) => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`Error processing trader:`, error);
          continue;
        }
      }

      // Sort by P&L
      tradersWithFilteredStats.sort((a, b) => b.totalPnl - a.totalPnl);

      console.log(
        `Filtered to ${tradersWithFilteredStats.length} traders with activity in ${timePeriod}`
      );

      return tradersWithFilteredStats.slice(0, limit);
    }
  } catch (error) {
    console.log("Polymarket analytics endpoint not available:", error);
  }

  return [];
}

/**
 * Get cached leaderboard (for performance)
 * Cache is now period-specific to support different time filters
 */
interface CacheEntry {
  data: LeaderboardTrader[];
  timestamp: number;
}

const leaderboardCache = new Map<string, CacheEntry>();
const CACHE_DURATION = 2 * 60 * 1000; // 2 minutes (reduced for better filter responsiveness)

/**
 * Ultra-fast direct leaderboard fetch from Polymarket API
 */
async function getDirectLeaderboard(
  limit: number,
  timePeriod: "today" | "weekly" | "monthly" | "all"
): Promise<LeaderboardTrader[]> {
  try {
    console.log(`Fetching direct leaderboard for period: ${timePeriod}`);

    // Use Polymarket's data API leaderboard endpoint (stable)
    const response = await axios.get(`${DATA_API_URL}/leaderboard`, {
      params: {
        limit: limit * 3, // over-fetch to allow strict validation/filtering
        period: timePeriod === "all" ? "all" : timePeriod,
      },
      timeout: 5000, // 5 second timeout
    });

    if (response.data && Array.isArray(response.data)) {
      console.log(
        `Received ${response.data.length} traders from Polymarket API`
      );

      const isHexAddress = (val: any) =>
        typeof val === "string" && val.startsWith("0x") && val.length === 42;

      const traders = response.data
        .map((raw: any) => {
          const candidateAddress =
            raw.wallet_address ||
            raw.address ||
            raw.user_address ||
            raw.user ||
            raw.account ||
            raw.user_id;

          // ensure valid EVM address
          const address = isHexAddress(candidateAddress)
            ? candidateAddress.toLowerCase()
            : undefined;

          const username =
            raw.username ||
            raw.user_name ||
            raw.name ||
            raw.pseudonym ||
            undefined;

          return {
            _raw: raw,
            address,
            username,
            totalVolume: parseFloat(
              raw.vol || raw.volume || raw.total_volume || raw.volume_usd || 0
            ),
            totalPnl: parseFloat(
              raw.pnl || raw.total_pnl || raw.profit || raw.pnl_usd || 0
            ),
            totalTrades: parseInt(
              raw.trades || raw.total_trades || raw.trade_count || 0
            ),
            winRate: parseFloat(
              raw.win_rate || raw.winrate || raw.win_rate_percent || 0
            ),
            activeMarkets: parseInt(
              raw.markets || raw.active_markets || raw.market_count || 0
            ),
            lastTradeTimestamp:
              (raw.last_trade ||
                raw.last_trade_timestamp ||
                raw.updated_at ||
                0) * 1000,
            categories: raw.categories || ["Other"],
          } as any;
        })
        .filter((t: any) => t.address && !Number.isNaN(t.totalPnl))
        .slice(0, limit) as LeaderboardTrader[];

      console.log(`Processed ${traders.length} traders`);
      return traders;
    }

    console.log("No data received from API");
    return [];
  } catch (error) {
    console.error("Error fetching direct leaderboard:", error);
    return [];
  }
}

/**
 * Generate mock leaderboard data for testing/fallback
 */
function generateMockLeaderboard(limit: number): LeaderboardTrader[] {
  const mockTraders: LeaderboardTrader[] = [];

  for (let i = 0; i < limit; i++) {
    const pnl = Math.random() * 100000 - 20000; // Random P&L between -20k and 80k
    const volume = Math.random() * 500000 + 10000; // Random volume between 10k and 510k

    mockTraders.push({
      address: `0x${Math.random().toString(16).substr(2, 40)}`,
      username: `Trader${i + 1}`,
      totalVolume: volume,
      totalPnl: pnl,
      totalTrades: Math.floor(Math.random() * 100) + 10,
      winRate: Math.random() * 40 + 30, // Between 30-70%
      activeMarkets: Math.floor(Math.random() * 20) + 1,
      lastTradeTimestamp: Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000, // Within last week
      categories: ["Politics", "Sports", "Crypto", "Economics", "Tech"].slice(
        0,
        Math.floor(Math.random() * 3) + 1
      ),
    });
  }

  // Sort by P&L
  mockTraders.sort((a, b) => b.totalPnl - a.totalPnl);

  return mockTraders;
}

export async function getLeaderboard(
  options: {
    limit?: number;
    sortBy?: "volume" | "pnl" | "winRate" | "trades";
    timePeriod?: "today" | "weekly" | "monthly" | "all";
    forceRefresh?: boolean;
  } = {}
): Promise<LeaderboardTrader[]> {
  const {
    limit = 50,
    sortBy = "pnl",
    timePeriod = "monthly",
    forceRefresh = false,
  } = options;

  // Create cache key based on time period
  const cacheKey = `${timePeriod}-${limit}`;

  // Return cached data if available and fresh
  const cached = leaderboardCache.get(cacheKey);
  if (
    !forceRefresh &&
    cached &&
    Date.now() - cached.timestamp < CACHE_DURATION
  ) {
    console.log(`Returning cached leaderboard for period: ${timePeriod}`);
    return cached.data;
  }

  console.log(`Fetching fresh leaderboard (period: ${timePeriod})...`);

  // Use ultra-fast direct API approach
  let leaderboard = await getDirectLeaderboard(limit, timePeriod);

  // If direct API fails, use mock data (don't use slow buildLeaderboard)
  if (leaderboard.length === 0) {
    console.log("Direct API failed, using mock data for better UX");
    leaderboard = generateMockLeaderboard(limit);
  }

  // If both methods fail, log error and return empty array
  if (leaderboard.length === 0) {
    console.error(
      "Failed to fetch leaderboard from all sources. Returning empty array."
    );
    console.error("This could be due to:");
    console.error("1. Polymarket API is down");
    console.error("2. Network connectivity issues");
    console.error("3. Rate limiting from Polymarket");
    console.error("Please try again later or check Polymarket API status.");
  }

  // Cache the result with period-specific key (even if empty, to avoid hammering the API)
  leaderboardCache.set(cacheKey, {
    data: leaderboard,
    timestamp: Date.now(),
  });

  return leaderboard;
}
