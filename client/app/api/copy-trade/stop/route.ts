import { NextRequest, NextResponse } from "next/server";

import { CopySession } from "@/lib/models/CopySession";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { user_proxy_address, trader_proxy_address } = body;

    if (!user_proxy_address || !trader_proxy_address) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const session = await CopySession.findOne({
      user_proxy_address,
      trader_proxy_address,
      status: "active",
    });

    if (!session) {
      return NextResponse.json(
        { error: "No active session found" },
        { status: 404 }
      );
    }

    session.status = "stopped";
    session.stopped_at = new Date();
    await session.save();

    return NextResponse.json({ success: true, session });
  } catch (error: any) {
    console.error("copy-trade/stop error:", error);
    return NextResponse.json(
      { error: "Failed to stop session" },
      { status: 500 }
    );
  }
}

