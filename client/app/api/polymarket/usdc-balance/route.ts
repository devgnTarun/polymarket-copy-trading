import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";

const USDC_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
];

// Default to Polygon PoS USDC.e
const DEFAULT_USDC_ADDRESS = "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const address = searchParams.get("address");
    const token = searchParams.get("token") || DEFAULT_USDC_ADDRESS;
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

    const contract = new ethers.Contract(token, USDC_ABI, provider);
    const [balance, decimals, symbol] = await Promise.all([
      contract.balanceOf(address),
      contract.decimals(),
      contract.symbol().catch(() => "USDC"),
    ]);

    const balanceUnits = ethers.utils.formatUnits(balance, decimals);
    return NextResponse.json({
      success: true,
      token,
      symbol,
      decimals,
      address,
      balanceRaw: balance.toString(),
      balance: Number(balanceUnits),
    });
  } catch (error: any) {
    console.error("USDC Balance error:", error);
    return NextResponse.json(
      { error: "Failed to fetch USDC balance", details: error?.message },
      { status: 500 }
    );
  }
}
