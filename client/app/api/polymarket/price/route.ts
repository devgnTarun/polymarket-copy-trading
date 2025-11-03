import { NextRequest, NextResponse } from "next/server";

export async function GET(_req: NextRequest) {
  try {
    // Try Coingecko first
    const cg = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=polygon-pos&vs_currencies=usd",
      { cache: "no-store" }
    );
    if (cg.ok) {
      const data = await cg.json();
      const usd = Number(data?.["polygon-pos"]?.usd);
      if (usd && isFinite(usd)) {
        return NextResponse.json({ success: true, symbol: "MATIC", usd });
      }
    }

    // Fallback to Coinbase
    const cb = await fetch(
      "https://api.coinbase.com/v2/prices/MATIC-USD/spot",
      {
        cache: "no-store",
      }
    );
    if (cb.ok) {
      const data = await cb.json();
      const usd = Number(data?.data?.amount);
      if (usd && isFinite(usd)) {
        return NextResponse.json({ success: true, symbol: "MATIC", usd });
      }
    }

    return NextResponse.json(
      { error: "Failed to fetch MATIC price from providers" },
      { status: 502 }
    );
  } catch (e: any) {
    console.error("Price error:", e);
    return NextResponse.json(
      { error: "Failed to fetch price", details: e?.message },
      { status: 500 }
    );
  }
}
