import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, User } from "@/lib/models/User";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const privyId = searchParams.get("privyId");
    if (!privyId) {
      return NextResponse.json(
        { error: "privyId is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await User.findOne({ privyId });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const safeAddress = (user as any)?.polyMarket?.safeAddress as
      | string
      | undefined;
    return NextResponse.json({
      hasSafeAddress: !!safeAddress,
      safeAddress: safeAddress || null,
    });
  } catch (error: any) {
    console.error("Safe status error:", error);
    return NextResponse.json(
      { error: "Failed to check safe status" },
      { status: 500 }
    );
  }
}
