import { NextRequest, NextResponse } from "next/server";

import { CopySession } from "@/lib/models/CopySession";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const user_proxy_address = searchParams.get("user_proxy_address");
    const user_email = searchParams.get("user_email");

    if (!user_proxy_address && !user_email) {
      return NextResponse.json(
        { error: "Either user_proxy_address or user_email is required" },
        { status: 400 }
      );
    }

    const query: any = {};
    if (user_proxy_address) query.user_proxy_address = user_proxy_address;
    if (user_email) query.user_email = user_email;

    const sessions = await CopySession.find(query).sort({
      created_at: -1,
    });
    return NextResponse.json({ success: true, sessions });
  } catch (error: any) {
    console.error("copy-trade/list error:", error);
    return NextResponse.json(
      { error: "Failed to fetch sessions" },
      { status: 500 }
    );
  }
}
