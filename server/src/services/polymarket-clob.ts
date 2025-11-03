// Backend Polymarket CLOB wrapper using latest API
import {
  ClobClient,
  Side,
  OrderType,
  AssetType,
} from "@polymarket/clob-client";
import { SignatureType } from "@polymarket/order-utils";
import { Wallet } from "ethers";
import { getUserBalance } from "./order.service";

export interface BackendOrderParams {
  privateKey: string; // follow er's EOA private key
  funderAddress: string; // follower's Polymarket proxy (funder)
  tokenId: string; // clob token id
  side: "BUY" | "SELL";
  size: number; // shares
  price: number; // 0-1
}

// Non-blocking order verification function
async function verifyOrderExecution(
  orderId: string,
  params: BackendOrderParams
): Promise<void> {
  try {
    // Skip verification if no order ID
    if (!orderId || orderId === "undefined") {
      console.log(`❌ Skipping verification - no valid order ID`);
      return;
    }

    console.log(`🔍 Starting verification for order: ${orderId}`);

    // Create wallet for verification
    const wallet = new Wallet(params.privateKey);

    // Create L1 client for verification
    let clobClient = new ClobClient(
      "https://clob.polymarket.com",
      137,
      wallet,
      undefined,
      SignatureType.POLY_GNOSIS_SAFE,
      params.funderAddress
    );

    // Get API credentials
    const originalConsoleError = console.error;
    console.error = function () {};
    let creds = await clobClient.createApiKey();
    console.error = originalConsoleError;

    if (!creds.key) {
      creds = await clobClient.deriveApiKey();
    }

    // Create L2 client with API credentials
    clobClient = new ClobClient(
      "https://clob.polymarket.com",
      137,
      wallet,
      creds,
      SignatureType.POLY_GNOSIS_SAFE,
      params.funderAddress
    );

    // Wait a bit for order to be processed
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Check order status
    const orderStatus = await clobClient.getOrder(orderId);

    if (orderStatus) {
      console.log(`✅ Order ${orderId} verification successful:`, {
        status: orderStatus.status,
        price: orderStatus.price,
      });

      // Additional verification: check order status
      if (orderStatus.status === "FILLED") {
        console.log(`🎉 Order ${orderId} was FILLED!`);
      } else {
        console.log(`⏳ Order ${orderId} status: ${orderStatus.status}`);
      }
    } else {
      console.log(`❌ Order ${orderId} verification failed - order not found`);
    }
  } catch (error: any) {
    console.error(`❌ Order ${orderId} verification error:`, error.message);
    // Don't throw - this is non-blocking verification
  }
}

export async function placeOrderRaw(
  params: BackendOrderParams
): Promise<{ success: boolean; orderId?: string; error?: string }> {
  try {
    // Guard params
    if (!params.privateKey || params.privateKey.length < 10) {
      return { success: false, error: "Missing private key" };
    }
    if (!params.funderAddress) {
      return { success: false, error: "Missing funder address" };
    }
    if (!params.tokenId) {
      return { success: false, error: "Missing token id" };
    }
    if (params.size <= 0 || params.price <= 0 || params.price > 1) {
      return { success: false, error: "Invalid size or price" };
    }

    console.log("privateKey", params.privateKey);

    // Create ethers v5 Wallet for compatibility
    const wallet = new Wallet(params.privateKey);

    // Create L1 client first (following reference pattern)
    let clobClient = new ClobClient(
      "https://clob.polymarket.com",
      137,
      wallet,
      undefined,
      SignatureType.POLY_GNOSIS_SAFE,
      params.funderAddress
    );

    // Create or derive API credentials (following reference pattern)
    const originalConsoleError = console.error;
    console.error = function () {};
    let creds = await clobClient.createApiKey();
    console.error = originalConsoleError;

    if (!creds.key) {
      creds = await clobClient.deriveApiKey();
    }

    // Create L2 client with API credentials
    clobClient = new ClobClient(
      "https://clob.polymarket.com",
      137,
      wallet,
      creds,
      SignatureType.POLY_GNOSIS_SAFE,
      params.funderAddress
    );

    const signedOrder = await clobClient.createOrder({
      side: params.side === "BUY" ? Side.BUY : Side.SELL,
      tokenID: params.tokenId,
      size: params.size,
      price: params.price,
    });

    // Post the order
    const response = await clobClient.postOrder(signedOrder, OrderType.GTC);

    // Check if order was actually created
    if (response && response.orderID) {
      // Non-blocking verification - don't wait for it
      verifyOrderExecution(response.orderID, params).catch((err) =>
        console.error("Order verification failed (non-blocking):", err)
      );
      return { success: true, orderId: response.orderID };
    } else {
      return {
        success: false,
        error: "Order creation failed - no order ID returned",
      };
    }
  } catch (error: any) {
    // Report error cleanly
    const message = error?.message || String(error);
    return { success: false, error: message };
  }
}
