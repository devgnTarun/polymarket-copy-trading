// Polymarket CLOB Client Service
// Wraps @polymarket/clob-client for placing real orders on Polymarket

import { ClobClient, Side, OrderType, SignatureType } from "@polymarket/clob-client";
import { ethers } from "ethers";

// Polymarket CLOB API endpoints
const CLOB_API_URL = "https://clob.polymarket.com";
const POLYGON_CHAIN_ID = 137;

export interface L2ApiCredentials {
  apiKey: string;
  secret: string;
  passphrase: string;
}

export interface OrderParams {
  tokenId: string; // Asset ID (clobTokenId)
  side: "BUY" | "SELL";
  size: number; // Number of shares
  price: number; // Price in 0-1 range (e.g., 0.65 = 65¢)
  orderType?: "GTC" | "FOK" | "GTD"; // Good-til-canceled, Fill-or-kill, Good-til-date
  expiration?: number; // Unix timestamp for GTD orders
}

export interface OrderResult {
  success: boolean;
  orderId?: string;
  orderHash?: string;
  error?: string;
  details?: any;
}

export interface OrderStatus {
  orderId: string;
  status: "LIVE" | "MATCHED" | "CANCELLED" | "EXPIRED";
  originalSize: number;
  sizeMatched: number;
  price: number;
  side: string;
  timestamp: number;
}

/**
 * Polymarket CLOB Client Service
 * Handles order placement, cancellation, and status checking
 */
export class PolymarketClobService {
  private client: ClobClient | null = null;
  private funderAddress: string | null = null;
  private l2Credentials: L2ApiCredentials | null = null;

  /**
   * Initialize the CLOB client with user's wallet and funder address
   * @param privateKey - User's private key or signer
   * @param funderAddress - User's Polymarket proxy (funder) address
   * @param signatureType - 1 for email/Magic, 2 for browser wallet
   */
  async initialize(
    privateKey: string | ethers.Wallet,
    funderAddress: string,
    signatureType: SignatureType = SignatureType.EOA
  ): Promise<void> {
    try {
      this.funderAddress = funderAddress;

      // Create the CLOB client
      this.client = new ClobClient(
        CLOB_API_URL,
        POLYGON_CHAIN_ID,
        privateKey,
        signatureType,
        funderAddress
      );

      console.log(`CLOB client initialized for funder: ${funderAddress}`);
    } catch (error) {
      console.error("Error initializing CLOB client:", error);
      throw new Error(`Failed to initialize CLOB client: ${error}`);
    }
  }

  /**
   * Derive L2 API credentials from user's wallet signature
   * This is a one-time operation per user
   * @returns L2 API credentials (key, secret, passphrase)
   */
  async deriveApiCredentials(): Promise<L2ApiCredentials> {
    if (!this.client) {
      throw new Error("CLOB client not initialized. Call initialize() first.");
    }

    try {
      // Derive or create API credentials
      const creds = await this.client.createOrDeriveApiKey();

      // Check if credentials were actually created
      if (!creds || !creds.apiKey || !creds.secret || !creds.passphrase) {
        throw new Error("API credentials not returned by CLOB client. Account may not be set up on Polymarket.");
      }

      this.l2Credentials = {
        apiKey: creds.apiKey,
        secret: creds.secret,
        passphrase: creds.passphrase,
      };

      console.log("✅ L2 API credentials derived successfully");
      console.log(`API Key: ${creds.apiKey.substring(0, 10)}...`);
      return this.l2Credentials;
    } catch (error: any) {
      console.error("❌ Error deriving API credentials:", error);

      // Check for specific error messages
      if (error.message?.includes("Could not create api key")) {
        throw new Error(
          "Account not set up on Polymarket. Please:\n" +
          "1. Go to https://polymarket.com\n" +
          "2. Connect this wallet\n" +
          "3. Place at least one trade to initialize your account\n" +
          "4. Then try again"
        );
      }

      throw new Error(`Failed to derive API credentials: ${error.message || error}`);
    }
  }

  /**
   * Set L2 API credentials (if already derived and stored)
   */
  setApiCredentials(credentials: L2ApiCredentials): void {
    this.l2Credentials = credentials;
  }

  /**
   * Place a limit order on Polymarket
   * @param params - Order parameters
   * @returns Order result with orderId if successful
   */
  async placeOrder(params: OrderParams): Promise<OrderResult> {
    if (!this.client) {
      throw new Error("CLOB client not initialized. Call initialize() first.");
    }

    if (!this.l2Credentials) {
      throw new Error("L2 API credentials not set. Call deriveApiCredentials() first.");
    }

    try {
      // Validate token ID
      if (!params.tokenId || params.tokenId.length === 0) {
        return {
          success: false,
          error: `Invalid token ID: ${params.tokenId}`,
        };
      }

      // Validate price (must be between 0 and 1)
      if (params.price < 0 || params.price > 1) {
        return {
          success: false,
          error: `Invalid price: ${params.price}. Must be between 0 and 1.`,
        };
      }

      // Validate size (must be positive)
      if (params.size <= 0) {
        return {
          success: false,
          error: `Invalid size: ${params.size}. Must be greater than 0.`,
        };
      }

      // Convert side to CLOB client format
      const side = params.side === "BUY" ? Side.BUY : Side.SELL;

      console.log("Creating order with params:", {
        tokenID: params.tokenId,
        price: params.price,
        size: params.size,
        side,
        funder: this.funderAddress,
      });

      // Place the order
      const order = await this.client.createOrder({
        tokenID: params.tokenId,
        price: params.price,
        size: params.size,
        side,
        feeRateBps: "0", // Fee rate in basis points (0 = no additional fee)
        nonce: Date.now(), // Use timestamp as nonce
        expiration: params.expiration || Math.floor(Date.now() / 1000) + 86400, // Default 24h expiration
      });

      // Sign the order
      const signedOrder = await this.client.signOrder(order);

      // Post the order to the CLOB
      const response = await this.client.postOrder(signedOrder, {
        apiKey: this.l2Credentials.apiKey,
        secret: this.l2Credentials.secret,
        passphrase: this.l2Credentials.passphrase,
      });

      console.log(`Order placed successfully: ${response.orderID}`);

      return {
        success: true,
        orderId: response.orderID,
        orderHash: response.transactionsHashes?.[0],
        details: response,
      };
    } catch (error: any) {
      console.error("Error placing order:", error);
      return {
        success: false,
        error: error.message || "Failed to place order",
        details: error,
      };
    }
  }

  /**
   * Place a marketable limit order (acts like a market order)
   * @param params - Order parameters (price will be adjusted for immediate execution)
   */
  async placeMarketOrder(params: OrderParams): Promise<OrderResult> {
    // For market orders, set price to extremes to ensure immediate fill
    const marketParams = {
      ...params,
      price: params.side === "BUY" ? 0.99 : 0.01, // Buy at max, sell at min
    };

    return this.placeOrder(marketParams);
  }

  /**
   * Cancel an order
   * @param orderId - Order ID to cancel
   */
  async cancelOrder(orderId: string): Promise<OrderResult> {
    if (!this.client) {
      throw new Error("CLOB client not initialized. Call initialize() first.");
    }

    if (!this.l2Credentials) {
      throw new Error("L2 API credentials not set.");
    }

    try {
      await this.client.cancelOrder(orderId, {
        apiKey: this.l2Credentials.apiKey,
        secret: this.l2Credentials.secret,
        passphrase: this.l2Credentials.passphrase,
      });

      console.log(`Order cancelled: ${orderId}`);

      return {
        success: true,
        orderId,
      };
    } catch (error: any) {
      console.error("Error cancelling order:", error);
      return {
        success: false,
        orderId,
        error: error.message || "Failed to cancel order",
      };
    }
  }

  /**
   * Get order status
   * @param orderId - Order ID to check
   */
  async getOrderStatus(orderId: string): Promise<OrderStatus | null> {
    if (!this.client) {
      throw new Error("CLOB client not initialized. Call initialize() first.");
    }

    try {
      const order = await this.client.getOrder(orderId);

      return {
        orderId: order.id,
        status: order.status as any,
        originalSize: parseFloat(order.originalSize),
        sizeMatched: parseFloat(order.sizeMatched),
        price: parseFloat(order.price),
        side: order.side,
        timestamp: order.timestamp,
      };
    } catch (error) {
      console.error("Error getting order status:", error);
      return null;
    }
  }

  /**
   * Get all open orders for the user
   */
  async getOpenOrders(): Promise<OrderStatus[]> {
    if (!this.client) {
      throw new Error("CLOB client not initialized. Call initialize() first.");
    }

    try {
      const orders = await this.client.getOrders();

      return orders
        .filter((order: any) => order.status === "LIVE")
        .map((order: any) => ({
          orderId: order.id,
          status: order.status,
          originalSize: parseFloat(order.originalSize),
          sizeMatched: parseFloat(order.sizeMatched),
          price: parseFloat(order.price),
          side: order.side,
          timestamp: order.timestamp,
        }));
    } catch (error) {
      console.error("Error getting open orders:", error);
      return [];
    }
  }

  /**
   * Get user's balance
   */
  async getBalance(): Promise<number> {
    if (!this.client || !this.funderAddress) {
      throw new Error("CLOB client not initialized.");
    }

    try {
      const balance = await this.client.getBalance();
      return parseFloat(balance);
    } catch (error) {
      console.error("Error getting balance:", error);
      return 0;
    }
  }
}

// Singleton instance
export const polymarketClobService = new PolymarketClobService();

