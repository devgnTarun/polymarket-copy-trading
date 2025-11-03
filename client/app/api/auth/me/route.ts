import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, User } from "@/lib/models/User";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const privyId = searchParams.get("privyId");
    const email = searchParams.get("email");

    if (!privyId && !email) {
      return NextResponse.json(
        { error: "privyId or email is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const query: any = {};
    if (privyId) query.privyId = privyId;
    if (!privyId && email) query.email = email;

    const user = await User.findOne(query);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Return full user document minus private key (already select: false)
    return NextResponse.json({ success: true, user });
  } catch (error: any) {
    console.error("Auth me error:", error);
    return NextResponse.json(
      { error: "Failed to fetch user", details: error?.message },
      { status: 500 }
    );
  }
}
