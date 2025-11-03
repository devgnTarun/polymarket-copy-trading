import { NextRequest, NextResponse } from "next/server";
import { CopiedTrade } from "@/lib/models/CopiedTrade";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const user_email = searchParams.get("user_email");
    const user_proxy_address = searchParams.get("user_proxy_address");
    const trader_proxy_address = searchParams.get("trader_proxy_address");
    const limit = Number(searchParams.get("limit") || 20);

    if (!user_email && !user_proxy_address) {
      return NextResponse.json(
        { error: "user_email or user_proxy_address is required" },
        { status: 400 }
      );
    }

    const query: any = {};
    if (user_email) query.user_email = user_email;
    if (user_proxy_address) query.user_proxy_address = user_proxy_address;
    if (trader_proxy_address) query.trader_proxy_address = trader_proxy_address;

    const trades = await CopiedTrade.find(query)
      .sort({ timestamp: -1 })
      .limit(Math.min(limit, 100))
      .lean();

    return NextResponse.json({ success: true, trades });
  } catch (e: any) {
    return NextResponse.json({ error: "Failed to load logs" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
