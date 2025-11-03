import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { CopySession } from "@/lib/models/CopySession";
import { CopiedTrade } from "@/lib/models/CopiedTrade";

const DATA_API_URL = "https://data-api.polymarket.com";

export async function GET() {
  try {
    const active = await CopySession.find({ status: "active" });
    // dedupe by trader
    const traderToSessions = new Map<string, any[]>();
    for (const s of active) {
      const key = (s.trader_proxy_address || "").toLowerCase();
      if (!traderToSessions.has(key)) traderToSessions.set(key, []);
      traderToSessions.get(key)!.push(s);
    }

    for (const [trader, sessions] of traderToSessions) {
      // fetch only the latest 2 trades
      const resp = await axios.get(`${DATA_API_URL}/trades`, {
        params: { maker: trader, limit: 1 },
        timeout: 7000,
      });
      const latest = Array.isArray(resp.data) ? resp.data : [];

      for (const session of sessions) {
        // load copied trade ids from separate collection
        const existing = await CopiedTrade.find({
          user_proxy_address: session.user_proxy_address,
          trader_proxy_address: session.trader_proxy_address,
        })
          .select("trade_id")
          .lean();
        const copiedIds = new Set(existing.map((t: any) => t.trade_id));

        const newTrades = latest.filter((t: any) => {
          const id =
            t.transactionHash ||
            t.txHash ||
            `${t.timestamp}-${t.asset_id || t.asset}`;
          return !copiedIds.has(id);
        });

        if (newTrades.length === 0) continue;

        // Resolve user's private key at call time: require client to provide or
        // alternatively fetch from wherever you store it. Here we cannot sign
        // without the key, so we skip actual order placement in this worker if
        // key isn't available server-side. Replace this with your real retrieval.
        const pk = null as any;
        if (!pk) {
          continue;
        }

        for (const t of newTrades) {
          const side = (t.side || "").toUpperCase();
          if (side !== "BUY") continue; // BUY only

          const tokenId = t.asset_id || t.asset;
          if (!tokenId) continue;
          const tradeId =
            t.transactionHash || t.txHash || `${t.timestamp}-${tokenId}`;
          try {
            await fetch(
              `${process.env.NEXT_PUBLIC_BASE_URL || ""}/api/polymarket/order`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userAddress: session.user_proxy_address,
                  privateKey: pk,
                  tokenId,
                  side: "BUY",
                  size: parseFloat(t.size),
                  price: parseFloat(t.price),
                  orderType: "limit",
                }),
              }
            );

            // record copied in separate collection
            await CopiedTrade.create({
              user_email: session.user_email,
              user_proxy_address: session.user_proxy_address,
              trader_proxy_address: session.trader_proxy_address,
              trade_id: tradeId,
              asset: String(tokenId),
              direction: "BUY",
              amount: Number(t.size || 0),
              timestamp: new Date((t.timestamp || 0) * 1000),
            });
          } catch (e) {
            // continue on error
          }
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: "worker failed" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
