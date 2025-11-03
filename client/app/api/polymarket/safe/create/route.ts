import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase, User } from "@/lib/models/User";
import { decryptString } from "@/lib/crypto";
import { ethers } from "ethers";
import { safeFactoryAbi } from "@/lib/safe-polymarket/abis/safeFactoryAbi";
import { SAFE_FACTORY_ADDRESS } from "@/lib/safe-polymarket/constants";
import { createSafeCreateSignature } from "@/lib/safe-polymarket/helper";
import { Zero, AddressZero } from "@ethersproject/constants";
import { splitSignature } from "@ethersproject/bytes";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { privyId } = await req.json();
    if (!privyId) {
      return NextResponse.json(
        { error: "privyId is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await User.findOne({ privyId }).select(
      "+polyMarket.privateKey polyMarket.safeAddress polyMarket.address"
    );
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // If already has a safe, return its address
    const existingSafe = (user as any)?.polyMarket?.safeAddress as
      | string
      | undefined;
    if (existingSafe) {
      return NextResponse.json({
        success: true,
        safeAddress: existingSafe,
        alreadyExists: true,
      });
    }

    const encrypted = (user as any)?.polyMarket?.privateKey as
      | string
      | undefined;
    if (!encrypted) {
      return NextResponse.json(
        { error: "No Polymarket private key found" },
        { status: 400 }
      );
    }

    const pk = decryptString(encrypted);
    console.log("pk", pk);
    const provider = new ethers.providers.InfuraProvider(
      137,
      process.env.INFURA_API_KEY
    );
    const wallet = new ethers.Wallet(pk, provider);

    const chainId = await wallet.getChainId();

    const factory = new ethers.Contract(
      SAFE_FACTORY_ADDRESS,
      safeFactoryAbi as any,
      wallet
    );

    const sig = await createSafeCreateSignature(wallet, chainId);

    const tx = await factory.createProxy(
      "0x0000000000000000000000000000000000000000",
      "0",
      "0x0000000000000000000000000000000000000000",
      splitSignature(sig),

      { gasPrice: ethers.utils.parseUnits("100", "gwei") }
    );

    console.log(`txn hash: ${tx.hash}`);

    const receipt = await tx.wait();

    console.log("receipt", receipt);
    // Parse ProxyCreation event
    const iface = new ethers.utils.Interface(safeFactoryAbi as any);
    let proxyAddress: string | undefined;
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== SAFE_FACTORY_ADDRESS.toLowerCase())
        continue;
      try {
        const parsed = iface.parseLog(log);
        if (parsed && parsed.name === "ProxyCreation") {
          proxyAddress = (parsed.args as any).proxy || parsed.args[0];
          break;
        }
      } catch {}
    }

    if (!proxyAddress) {
      return NextResponse.json(
        {
          error: "Failed to determine Safe address from receipt",
          txHash: tx.hash,
        },
        { status: 500 }
      );
    }

    (user as any).polyMarket = {
      ...(user as any).polyMarket,
      safeAddress: proxyAddress,
    };
    await user.save();

    return NextResponse.json({
      success: true,
      safeAddress: proxyAddress,
      txHash: tx.hash,
    });
  } catch (error: any) {
    console.error("Create Safe error:", error);
    const message = String(error?.reason || error?.message || "").toLowerCase();
    const code = error?.code;
    const bodyText = String(error?.body || "").toLowerCase();
    const isInsufficient =
      code === "INSUFFICIENT_FUNDS" ||
      message.includes("insufficient funds") ||
      bodyText.includes("insufficient funds");

    if (isInsufficient) {
      return NextResponse.json(
        {
          error: "INSUFFICIENT_FUNDS",
          details:
            "Insufficient MATIC to cover gas. Please deposit ~0.5 MATIC and try again.",
        },
        { status: 402 }
      );
    }

    return NextResponse.json(
      { error: "Failed to create Safe", details: error?.message },
      { status: 500 }
    );
  }
}
