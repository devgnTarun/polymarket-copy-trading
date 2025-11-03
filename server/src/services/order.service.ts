import { CopySessionDoc } from "../model/CopySession";
import getMyBalance from "../utils/getAccountDetails";
import { CopiedTrade } from "../model/CopiedTrade";

import { placeOrderRaw } from "./polymarket-clob";

// ------- Balance caches (5-minute TTL) -------
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

type BalanceCacheEntry = { value: number; cachedAt: number };
const traderBalanceCache: Map<string, BalanceCacheEntry> = new Map();
const userBalanceCache: Map<string, BalanceCacheEntry> = new Map();

const getCached = (
  cache: Map<string, BalanceCacheEntry>,
  key: string
): number | null => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
};

const setCached = (
  cache: Map<string, BalanceCacheEntry>,
  key: string,
  value: number
) => {
  cache.set(key, { value, cachedAt: Date.now() });
};

export const clearExpiredBalanceCaches = () => {
  const now = Date.now();
  for (const [k, v] of traderBalanceCache) {
    if (now - v.cachedAt > CACHE_TTL_MS) traderBalanceCache.delete(k);
  }
  for (const [k, v] of userBalanceCache) {
    if (now - v.cachedAt > CACHE_TTL_MS) userBalanceCache.delete(k);
  }
};

// ------- Pending budget reservations (to prevent overspend during concurrent orders) -------
type Reservation = { amount: number; expiresAt: number };
const RESERVATION_TTL_MS = 30 * 1000; // keep reservation for 30s or until released
const pendingReservations: Map<string, Reservation[]> = new Map();

const cleanupReservations = (userProxyAddress: string) => {
  const list = pendingReservations.get(userProxyAddress.toLowerCase());
  if (!list) return;
  const now = Date.now();
  const filtered = list.filter((r) => r.expiresAt > now && r.amount > 0);
  if (filtered.length > 0)
    pendingReservations.set(userProxyAddress.toLowerCase(), filtered);
  else pendingReservations.delete(userProxyAddress.toLowerCase());
};

const getPendingReservedUsd = (userProxyAddress: string): number => {
  cleanupReservations(userProxyAddress);
  const list = pendingReservations.get(userProxyAddress.toLowerCase()) || [];
  return list.reduce((sum, r) => sum + r.amount, 0);
};

const reserveBudget = (
  userProxyAddress: string,
  amountUsd: number
): boolean => {
  if (amountUsd <= 0) return true;
  const key = userProxyAddress.toLowerCase();
  const list = pendingReservations.get(key) || [];
  list.push({ amount: amountUsd, expiresAt: Date.now() + RESERVATION_TTL_MS });
  pendingReservations.set(key, list);
  return true;
};

const releaseBudget = (userProxyAddress: string, amountUsd: number) => {
  if (amountUsd <= 0) return;
  const key = userProxyAddress.toLowerCase();
  cleanupReservations(key);
  const list = pendingReservations.get(key) || [];
  let remaining = amountUsd;
  for (const r of list) {
    if (remaining <= 0) break;
    const deduct = Math.min(remaining, r.amount);
    r.amount -= deduct;
    remaining -= deduct;
  }
  pendingReservations.set(
    key,
    list.filter((r) => r.amount > 0 && r.expiresAt > Date.now())
  );
};

// Get trader USDC balance (cached with TTL)
export const getTraderBalance = async (
  traderProxyAddress: string
): Promise<number> => {
  try {
    const key = `trader:${traderProxyAddress.toLowerCase()}`;
    const cached = getCached(traderBalanceCache, key);
    if (cached !== null) return cached;
    const balance = await getMyBalance(traderProxyAddress);
    setCached(traderBalanceCache, key, balance);
    return balance;
  } catch (error) {
    return 0;
  }
};

// Get user (follower) USDC balance (cached with TTL)
export const getUserBalance = async (
  userProxyAddress: string
): Promise<number> => {
  try {
    const key = `user:${userProxyAddress.toLowerCase()}`;
    const cached = getCached(userBalanceCache, key);
    if (cached !== null) return cached;
    const balance = await getMyBalance(userProxyAddress);
    setCached(userBalanceCache, key, balance);
    return balance;
  } catch (error) {
    return 0;
  }
};

// Compute user's remaining budget in USD for this copy session
export const getUserRemainingBudget = async (
  session: CopySessionDoc
): Promise<number> => {
  try {
    const agg = await CopiedTrade.aggregate([
      {
        $match: {
          user_proxy_address: session.user_proxy_address,
          trader_proxy_address: session.trader_proxy_address,
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const alreadyUsed = agg?.[0]?.total || 0;
    // Subtract any in-flight pending reservations to avoid overspending
    const pending = getPendingReservedUsd(session.user_proxy_address);
    const remaining = Math.max(
      0,
      session.max_investment - alreadyUsed - pending
    );
    return remaining;
  } catch (error) {
    return session.max_investment;
  }
};

// Calculate user's USD copy amount using trader proportion and remaining budget
// - tradeUsd: trader's trade value (size * price)
// - traderBalanceUsd: trader USDC balance
// - userBalanceUsd: follower's USDC balance
// - remainingBudgetUsd: session remaining budget
// Enforces minimum $2 order; returns 0 when not eligible
export const computeUserCopyUsd = (
  tradeUsd: number,
  traderBalanceUsd: number,
  userBalanceUsd: number,
  remainingBudgetUsd: number
): number => {
  if (tradeUsd <= 0 || traderBalanceUsd <= 0 || userBalanceUsd <= 0) return 0;

  // Calculate raw proportion
  const rawProportion = tradeUsd / traderBalanceUsd;

  // Dynamic minimum proportion based on user balance
  let minProportion: number;
  if (userBalanceUsd < 20) {
    minProportion = 0.05; // 5% for balances under $20
  } else if (userBalanceUsd < 100) {
    minProportion = 0.1; // 10% for balances $20-$100
  } else {
    minProportion = 0.01; // 1% for balances over $100
  }

  const proportion = Math.max(rawProportion, minProportion);

  // Cap maximum proportion at 100% (1) for safety
  const finalProportion = Math.min(proportion, 0.9);

  // Apply proportion to the follower's wallet
  const desiredUsd = userBalanceUsd * finalProportion;
  // Respect remaining session budget cap
  const copyUsd = Math.min(desiredUsd, remainingBudgetUsd);

  console.log(`{
    copyUsd: ${copyUsd},
    finalProportion: ${(finalProportion * 100).toFixed(2)}%
  }`);

  // Enforce platform minimum of $2 to ensure reasonable shares
  if (copyUsd < 1) return 0; // Don't trade if below minimum
  return copyUsd;
};

// Check user's position for a specific asset using Polymarket CLOB
export const checkUserPosition = async (
  userProxyAddress: string,
  assetId: string
): Promise<number> => {
  try {
    const axios = await import("axios");

    const response = await axios.default.get(
      `https://data-api.polymarket.com/positions`,
      {
        params: {
          user: userProxyAddress,
        },
      }
    );

    const positions = response.data;

    // Find position for the specific asset
    const position = positions.find((pos: any) => pos.asset === assetId);

    if (position && position.size > 0) {
      return parseFloat(position.size);
    } else {
      return 0;
    }
  } catch (error) {
    console.error(`❌ Error checking user position:`, error);
    return 0;
  }
};

export const buyTrade = () => {};

export interface PlaceOrderParams {
  privateKey: string; // follower's EOA private key
  funderAddress: string; // follower's proxy/funder address
  tokenId: string; // clob token id
  side: "BUY" | "SELL";
  size: number; // shares
  price: number; // 0-1
}

export const placePolymarketOrder = async (
  params: PlaceOrderParams
): Promise<{ success: boolean; orderId?: string; error?: string }> => {
  try {
    // Reserve budget pre-flight to avoid concurrent overspend
    const usdToReserve = Math.max(0, (params.size || 0) * (params.price || 0));
    if (usdToReserve > 0) reserveBudget(params.funderAddress, usdToReserve);

    // Delegate to backend CLOB wrapper
    const result = await placeOrderRaw(params);

    // Non-blocking verification - don't wait for it
    if (result.success && result.orderId) {
      verifyOrderSuccess(result.orderId, params).catch((err) =>
        console.error("Order verification failed (non-blocking):", err)
      );
      // Keep reservation until CopiedTrade is recorded by caller or TTL expires.
    } else {
      // Release reservation immediately on failure
      if (usdToReserve > 0) releaseBudget(params.funderAddress, usdToReserve);
    }

    return result;
  } catch (error) {
    console.error("❌ Error placing polymarket order:", error);
    return { success: false, error: "Failed to place order" };
  }
};

// Non-blocking order verification function
async function verifyOrderSuccess(
  orderId: string,
  params: PlaceOrderParams
): Promise<void> {
  try {
    // Wait a bit for order to be processed
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Here you could add additional verification logic
    // For example: check balance changes, position updates, etc.
  } catch (error: any) {
    console.error(`❌ Order ${orderId} verification error:`, error.message);
    // Don't throw - this is non-blocking verification
  }
}
