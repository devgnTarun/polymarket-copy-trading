// Polymarket API Types

export interface PolymarketTrade {
  proxyWallet: string; // User's wallet address (0x-prefixed, 40 hex chars)
  side: "BUY" | "SELL";
  asset: string;
  asset_id: string; // Token ID for the asset
  conditionId: string; // 0x-prefixed 64-hex string
  size: number; // Trade size in tokens
  price: number; // Price (0-1 range, e.g., 0.65 = 65¢)
  timestamp: number; // Unix timestamp in seconds
  title: string; // Market title
  slug: string; // Market slug
  icon?: string;
  eventSlug?: string;
  outcome: string; // What they bet on (e.g., "Yes", "No")
  outcomeIndex: number;
  name?: string;
  pseudonym?: string;
  bio?: string;
  profileImage?: string;
  profileImageOptimized?: string;
  transactionHash: string;
}

export interface PolymarketActivity {
  proxyWallet: string;
  timestamp: number;
  conditionId: string;
  type: "TRADE" | "SPLIT" | "MERGE" | "REDEEM" | "REWARD" | "CONVERSION";
  size: number;
  usdcSize: number; // Trade size in USDC
  transactionHash: string;
  price: number;
  asset: string;
  side: "BUY" | "SELL";
  outcomeIndex: number;
  title: string;
  slug: string;
  icon?: string;
  eventSlug?: string;
  outcome: string;
  name?: string;
  pseudonym?: string;
  bio?: string;
  profileImage?: string;
  profileImageOptimized?: string;
}

export interface TraderStats {
  address: string;
  totalTrades: number;
  totalVolume: number; // in USDC
  winRate: number; // percentage
  profitLoss: number; // in USDC
  lastTradeTimestamp: number;
}

export interface CopyTradeConfig {
  traderAddress: string;
  userAddress: string;
  budget: number; // Total budget allocated for copy trading this trader
  isActive: boolean;
  lastProcessedTimestamp: number; // Last trade timestamp we've processed
  copyRatio: number; // Percentage of trader's position to copy (0-1)
  polymarketApiKey?: string; // User's Polymarket API key for placing trades (optional - if not provided, trades are simulated)
  funderAddress?: string; // User's Polymarket proxy (funder) address
  l2ApiKey?: string; // L2 API key (encrypted)
  l2Secret?: string; // L2 secret (encrypted)
  l2Passphrase?: string; // L2 passphrase (encrypted)
}

export interface CopyTradeExecution {
  id: string;
  originalTrade: PolymarketTrade;
  copyTradeConfig: CopyTradeConfig;
  executedSize: number;
  executedPrice: number;
  executedAt: number;
  status: "pending" | "executed" | "failed";
  error?: string;
  orderId?: string; // Polymarket order ID (if trade was executed)
}

export interface TraderProfile {
  address: string;
  name?: string;
  pseudonym?: string;
  bio?: string;
  profileImage?: string;
  stats: TraderStats;
  recentTrades: PolymarketTrade[];
}

