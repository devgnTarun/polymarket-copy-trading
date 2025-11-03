import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const address = searchParams.get("address");
    if (!address) {
      return NextResponse.json(
        { error: "address is required" },
        { status: 400 }
      );
    }

    const infuraKey = process.env.INFURA_API_KEY;
    if (!infuraKey) {
      return NextResponse.json(
        { error: "INFURA_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const provider = new ethers.providers.JsonRpcProvider(
      `https://polygon-mainnet.infura.io/v3/${infuraKey}`,
      { name: "polygon", chainId: 137 }
    );
    const balanceWei = await provider.getBalance(address);
    const balanceMatic = Number(ethers.utils.formatEther(balanceWei));
    return NextResponse.json({
      success: true,
      address,
      balanceWei: balanceWei.toString(),
      balanceMatic,
    });
  } catch (error: any) {
    console.error("Balance error:", error);
    return NextResponse.json(
      { error: "Failed to fetch balance", details: error?.message },
      { status: 500 }
    );
  }
}
