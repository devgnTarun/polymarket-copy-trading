import { NextRequest, NextResponse } from "next/server";
import { polymarketClobService } from "@/lib/polymarket/clob-client";
import { funderResolver } from "@/lib/polymarket/funder-resolver";
import { ethers } from "ethers";

/**
 * POST /api/polymarket/order
 * Place an order on Polymarket (CLOB API handles all validation)
 *
 * Request body:
 * {
 *   userAddress: string;
 *   privateKey: string;        // For testing - use signature in production
 *   tokenId: string;           // CLOB token ID
 *   side: "BUY" | "SELL";
 *   size: number;              // Number of shares
 *   price: number;             // Price in 0-1 range
 *   orderType?: "limit" | "market";
 * }
 *
 * Note: No Gamma API validation - CLOB API validates tick size, min size, etc.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      userAddress,
      privateKey,
      tokenId,
      side,
      size,
      price,
      orderType = "limit",
    } = body;

    // Validate inputs
    if (!userAddress || !userAddress.startsWith("0x")) {
      return NextResponse.json(
        { error: "Invalid user address" },
        { status: 400 }
      );
    }

    if (!privateKey) {
      return NextResponse.json(
        { error: "Private key is required" },
        { status: 400 }
      );
    }

    if (!tokenId) {
      return NextResponse.json(
        { error: "Token ID is required" },
        { status: 400 }
      );
    }

    if (side !== "BUY" && side !== "SELL") {
      return NextResponse.json(
        { error: "Side must be BUY or SELL" },
        { status: 400 }
      );
    }

    if (typeof size !== "number" || size <= 0) {
      return NextResponse.json(
        { error: "Size must be a positive number" },
        { status: 400 }
      );
    }

    if (typeof price !== "number" || price < 0 || price > 1) {
      return NextResponse.json(
        { error: "Price must be between 0 and 1" },
        { status: 400 }
      );
    }

    console.log(`Placing ${orderType} order for user: ${userAddress}`);
    console.log(`Token: ${tokenId}, Side: ${side}, Size: ${size}, Price: ${price}`);

    // Step 1: Create ethers Wallet from private key
    const wallet = new ethers.Wallet(privateKey);
    console.log(`Wallet address: ${wallet.address}`);

    // Step 2: Use wallet address as funder (for EOA/direct trading)
    // For new users or direct wallet trading, the funder is the wallet itself
    const funderAddress = wallet.address;
    console.log(`Using funder address: ${funderAddress}`);

    // Step 3: Initialize CLOB client with Wallet object
    // SignatureType.EOA = 2 (for browser wallet users)
    await polymarketClobService.initialize(
      wallet,
      funderAddress,
      2 // SignatureType.EOA
    );

    // Step 4: Derive L2 credentials (if not already done)
    // In production, retrieve from encrypted storage
    const credentials = await polymarketClobService.deriveApiCredentials();

    // Step 5: Place the order (CLOB API handles all validation)
    let result;

    if (orderType === "market") {
      result = await polymarketClobService.placeMarketOrder({
        tokenId,
        side,
        size,
        price,
      });
    } else {
      result = await polymarketClobService.placeOrder({
        tokenId,
        side,
        size,
        price,
      });
    }

    if (result.success) {
      console.log(`Order placed successfully: ${result.orderId}`);

      return NextResponse.json({
        success: true,
        orderId: result.orderId,
        orderHash: result.orderHash,
        executedSize: size,
        executedPrice: price,
        funderAddress: funderAddress,
      });
    } else {
      console.error(`Order failed: ${result.error}`);

      return NextResponse.json(
        {
          success: false,
          error: result.error,
          details: result.details,
        },
        { status: 400 }
      );
    }
  } catch (error: any) {
    console.error("Error placing order:", error);
    return NextResponse.json(
      {
        error: "Failed to place order",
        details: error.message,
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/polymarket/order
 * Get order status
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId");

    if (!orderId) {
      return NextResponse.json(
        { error: "orderId is required" },
        { status: 400 }
      );
    }

    // Get order status
    const status = await polymarketClobService.getOrderStatus(orderId);

    if (!status) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(status);
  } catch (error: any) {
    console.error("Error getting order status:", error);
    return NextResponse.json(
      { error: "Failed to get order status" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/polymarket/order
 * Cancel an order
 */
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId");

    if (!orderId) {
      return NextResponse.json(
        { error: "orderId is required" },
        { status: 400 }
      );
    }

    // Cancel order
    const result = await polymarketClobService.cancelOrder(orderId);

    if (result.success) {
      return NextResponse.json({
        success: true,
        orderId: result.orderId,
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
        },
        { status: 400 }
      );
    }
  } catch (error: any) {
    console.error("Error cancelling order:", error);
    return NextResponse.json(
      { error: "Failed to cancel order" },
      { status: 500 }
    );
  }
}

