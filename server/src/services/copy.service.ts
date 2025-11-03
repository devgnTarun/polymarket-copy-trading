import { CopySession } from "../model/CopySession";
import { CopySessionDoc } from "../model/CopySession";
import { CopiedTrade } from "../model/CopiedTrade";
import {
  computeUserCopyUsd,
  getTraderBalance,
  getUserRemainingBudget,
  getUserBalance,
  clearExpiredBalanceCaches,
  placePolymarketOrder,
  checkUserPosition,
} from "./order.service";
import { calculateAndSendCommission } from "./commission.service";

// Best-effort market id extractor from Polymarket trade payloads
const getMarketId = (trade: any): string => {
  return (
    trade?.market_id ||
    trade?.marketId ||
    trade?.market?.id ||
    trade?.conditionId ||
    trade?.condition_id ||
    trade?.market?.conditionId ||
    ""
  );
};

// Get all active copy sessions for a specific trader
const getActiveSessionsForTrader = async (
  traderAddress: string
): Promise<CopySessionDoc[]> => {
  try {
    const sessions = await CopySession.find({
      status: "active",
      trader_proxy_address: { $regex: new RegExp(`^${traderAddress}$`, "i") },
    });
    return sessions;
  } catch (error) {
    console.error("❌ Error fetching sessions for trader:", error);
    return [];
  }
};

// Check if a trade has already been copied for a user
const isTradeAlreadyCopied = async (
  userAddress: string,
  tradeId: string
): Promise<boolean> => {
  try {
    const existingTrade = await CopiedTrade.findOne({
      user_proxy_address: userAddress,
      trade_id: tradeId,
    });
    return !!existingTrade;
  } catch (error) {
    console.error("❌ Error checking if trade already copied:", error);
    return false;
  }
};

// Process a real-time trade from a monitored trader
export const processTraderTrade = async (trade: any, traderAddress: string) => {
  try {
    console.log(`🔄 Processing trade for trader: ${traderAddress}`);

    // Clear expired balance caches
    clearExpiredBalanceCaches();

    // Get all active sessions for this trader
    const sessions = await getActiveSessionsForTrader(traderAddress);

    if (sessions.length === 0) {
      return;
    }

    // Extract trade details
    const tradeId: string = trade.transactionHash || trade.trade_id || "";
    const tradeTsSec: number = trade.timestamp;
    const assetId: string = trade.asset_id || trade.asset;
    const direction: string = trade.side;
    const amount: number = Number(trade.size);
    const price: number = Number(trade.price);

    if (!tradeId) {
      console.log("⚠ No trade ID found, skipping");
      return;
    }

    // Process each follower's copy trade in parallel
    await Promise.allSettled(
      sessions.map(async (session) => {
        try {
          await processFollowerCopyTrade(
            session,
            trade,
            tradeId,
            tradeTsSec,
            assetId,
            direction,
            amount,
            price
          );
        } catch (error) {
          console.error(
            `❌ Error processing copy trade for user ${session.user_email}:`,
            error
          );
        }
      })
    );
  } catch (error) {
    console.error("❌ Error processing trader trade:", error);
  }
};

// Process copy trade for a single follower
const processFollowerCopyTrade = async (
  session: CopySessionDoc,
  trade: any,
  tradeId: string,
  tradeTsSec: number,
  assetId: string,
  direction: string,
  amount: number,
  price: number
) => {
  const userAddr = session.user_proxy_address;

  // Check if trade already copied (prevent duplicates)
  const alreadyCopied = await isTradeAlreadyCopied(userAddr, tradeId);
  if (alreadyCopied) {
    return;
  }

  // Handle BUY trades
  if (direction === "BUY") {
    await processBuyTrade(
      session,
      trade,
      tradeId,
      tradeTsSec,
      assetId,
      amount,
      price
    );
  }
  // Handle SELL trades
  else if (direction === "SELL") {
    await processSellTrade(
      session,
      trade,
      tradeId,
      tradeTsSec,
      assetId,
      amount,
      price
    );
  }
};

// Process BUY trade
const processBuyTrade = async (
  session: CopySessionDoc,
  trade: any,
  tradeId: string,
  tradeTsSec: number,
  assetId: string,
  amount: number,
  price: number
) => {
  const userAddr = session.user_proxy_address;

  // Compute trader trade USD value
  const tradeUsd = amount * price;

  // Get balances
  const traderBalanceUsd = await getTraderBalance(session.trader_proxy_address);
  const userBalanceUsd = await getUserBalance(userAddr);
  const remainingBudgetUsd = await getUserRemainingBudget(session);

  // Calculate copy amount using proportional method
  const copyUsd = computeUserCopyUsd(
    tradeUsd,
    traderBalanceUsd,
    userBalanceUsd,
    remainingBudgetUsd
  );

  if (copyUsd <= 0) {
    return;
  }

  // Convert USD to shares
  const copySize = copyUsd / Math.max(price, 0.000001);

  // Place order
  let executed = false;
  let placedOrderId: string | undefined = undefined;

  const maybeKey = (session as any).private_key_hash as string | undefined;
  if (maybeKey && maybeKey.length > 10) {
    try {
      const result = await placePolymarketOrder({
        privateKey: session.private_key_hash,
        funderAddress: userAddr,
        tokenId: assetId,
        side: "BUY",
        size: copySize,
        price,
      });

      if (result.success) {
        executed = true;
        placedOrderId = result.orderId;
        console.log(
          `✅ BUY ORDER PLACED - User: ${userAddr}, Amount: $${copyUsd.toFixed(
            2
          )}`
        );
      } else {
        console.error(
          `❌ BUY ORDER FAILED - User: ${userAddr}, Error: ${result.error}`
        );
      }
    } catch (e) {
      console.error(`❌ BUY ORDER EXCEPTION for user ${userAddr}:`, e);
    }
  } else {
    // Simulation fallback
    executed = true;
    placedOrderId = `sim_${Date.now()}`;
    console.log(`🎭 SIMULATED BUY ORDER - User: ${userAddr}`);
  }

  // Record the trade if executed
  if (executed) {
    await recordCopiedTrade(
      session,
      trade,
      tradeId,
      tradeTsSec,
      assetId,
      "BUY",
      copyUsd,
      placedOrderId
    );
  }
};

// Process SELL trade
const processSellTrade = async (
  session: CopySessionDoc,
  trade: any,
  tradeId: string,
  tradeTsSec: number,
  assetId: string,
  amount: number,
  price: number
) => {
  const userAddr = session.user_proxy_address;

  // Check if user has copied BUY trades for this asset from this trader
  const copiedBuyTrades = await CopiedTrade.find({
    user_proxy_address: userAddr,
    trader_proxy_address: {
      $regex: new RegExp(`^${session.trader_proxy_address}$`, "i"),
    },
    asset: { $regex: new RegExp(`^${assetId}$`, "i") },
    direction: "BUY",
    settled: false, // Use settled field instead of status
  });

  if (copiedBuyTrades.length === 0) {
    return;
  }

  // Check user's actual position on Polymarket
  const userPosition = await checkUserPosition(userAddr, assetId);

  if (!userPosition || userPosition <= 0) {
    // Fallback: Calculate shares from copied trades if API fails
    const totalCopiedShares = copiedBuyTrades.reduce(
      (sum, trade) => sum + trade.amount / price, // USD amount / current sell price = shares
      0
    );

    if (totalCopiedShares <= 0) {
      return;
    }

    // Use the calculated shares instead of API position
    const sharesToSell = totalCopiedShares;

    // Place SELL order with fallback shares
    await placeSellOrder(
      session,
      trade,
      tradeId,
      tradeTsSec,
      assetId,
      sharesToSell,
      price,
      copiedBuyTrades
    );
    return;
  }

  // Calculate total shares to sell from USD amounts
  // Each trade.amount is in USD, so we need to convert to shares using the current price
  const totalCopiedShares = copiedBuyTrades.reduce(
    (sum, trade) => sum + trade.amount / price, // USD amount / current sell price = shares
    0
  );
  const sharesToSell = Math.min(userPosition, totalCopiedShares);

  if (sharesToSell <= 0) {
    return;
  }

  // Place SELL order
  await placeSellOrder(
    session,
    trade,
    tradeId,
    tradeTsSec,
    assetId,
    sharesToSell,
    price,
    copiedBuyTrades
  );
};

// Place SELL order helper function
const placeSellOrder = async (
  session: CopySessionDoc,
  trade: any,
  tradeId: string,
  tradeTsSec: number,
  assetId: string,
  sharesToSell: number,
  price: number,
  copiedBuyTrades: any[]
) => {
  const userAddr = session.user_proxy_address;

  let executed = false;
  let placedOrderId: string | undefined = undefined;

  const maybeKey = (session as any).private_key_hash as string | undefined;
  if (maybeKey && maybeKey.length > 10) {
    try {
      const result = await placePolymarketOrder({
        privateKey: session.private_key_hash,
        funderAddress: userAddr,
        tokenId: assetId,
        side: "SELL",
        size: sharesToSell,
        price,
      });

      if (result.success) {
        executed = true;
        placedOrderId = result.orderId;
        console.log(
          `✅ SELL ORDER PLACED - User: ${userAddr}, Shares: ${sharesToSell.toFixed(
            2
          )}`
        );
      } else {
        console.error(
          `❌ SELL ORDER FAILED - User: ${userAddr}, Error: ${result.error}`
        );
      }
    } catch (e) {
      console.error(`❌ SELL ORDER EXCEPTION for user ${userAddr}:`, e);
    }
  } else {
    // Simulation fallback
    executed = true;
    placedOrderId = `sell_sim_${Date.now()}`;
    console.log(`🎭 SIMULATED SELL ORDER - User: ${userAddr}`);
  }

  // Record the SELL trade if executed
  if (executed) {
    await recordCopiedTrade(
      session,
      trade,
      tradeId,
      tradeTsSec,
      assetId,
      "SELL",
      sharesToSell * price, // USD value of sell
      placedOrderId
    );

    // Mark the copied BUY trades as settled
    await CopiedTrade.updateMany(
      {
        user_proxy_address: userAddr,
        trader_proxy_address: {
          $regex: new RegExp(`^${session.trader_proxy_address}$`, "i"),
        },
        asset: { $regex: new RegExp(`^${assetId}$`, "i") },
        direction: "BUY",
        settled: false,
      },
      {
        settled: true,
        settled_at: new Date(),
      }
    );

    // Fire-and-forget commission calculation (does not block flow)
    try {
      const buyUsdTotal = copiedBuyTrades.reduce(
        (sum, t) => sum + Number(t.amount || 0),
        0
      );
      const sellUsdTotal = sharesToSell * price;
      void calculateAndSendCommission({
        userEmail: session.user_email,
        userProxyAddress: session.user_proxy_address,
        traderProxyAddress: session.trader_proxy_address,
        assetId,
        buyUsdTotal,
        sellUsdTotal,
        sellOrderId: placedOrderId,
        tradeId,
        soldAt: new Date(tradeTsSec * 1000),
        privateKey: session.private_key_hash,
      });
    } catch (e) {
      console.error("⚠️ Commission calculation scheduling failed:", e);
    }
  }
};

// Record copied trade in database
const recordCopiedTrade = async (
  session: CopySessionDoc,
  trade: any,
  tradeId: string,
  tradeTsSec: number,
  assetId: string,
  direction: string,
  amount: number,
  orderId?: string
) => {
  try {
    await CopiedTrade.create({
      user_email: session.user_email,
      user_proxy_address: session.user_proxy_address,
      market_id: getMarketId(trade),
      trader_proxy_address: session.trader_proxy_address,
      trade_id: tradeId,
      asset: assetId,
      direction,
      amount, // USD amount used
      timestamp: new Date(tradeTsSec * 1000),
      order_id: orderId,
      status: direction === "SELL" ? "settled" : "pending",
    });
  } catch (err) {
    console.error(
      `❌ Failed to record CopiedTrade for user ${session.user_email}:`,
      err
    );
  }
};
