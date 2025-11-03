import WebSocket from "ws";
import { CopiedTrade } from "../model/CopiedTrade";
import axios from "axios";

interface TokenTransferEvent {
  transactionHash: string;
  blockNumber: number;
  from: string;
  to: string;
  amount: string;
  token: {
    address: string;
    symbol: string;
    name: string;
  };
  timestamp: number;
  method: string;
}

interface MonitorConfig {
  websocketUrl: string;
  apiUrl: string;
  apiKey?: string;
  // Alternative WebSocket providers for token transfers
  alchemyWsUrl?: string;
  infuraWsUrl?: string;
  // Blockchain explorer APIs
  etherscanApiUrl?: string;
  etherscanApiKey?: string;
}

class MonitorService {
  private ws: WebSocket | null = null;
  private config: MonitorConfig;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private reconnectDelay: number = 5000;
  private monitoredAddresses: Set<string> = new Set();

  constructor(config: MonitorConfig) {
    this.config = config;
  }

  /**
   * Start monitoring OUT events for all users with active copied trades
   */
  async startMonitoring(): Promise<void> {
    try {
      console.log("🚀 Starting monitor service...");

      // Get all unique user proxy addresses from copied trades
      await this.loadMonitoredAddresses();

      if (this.monitoredAddresses.size === 0) {
        console.log("⚠️ No user proxy addresses found to monitor");
        return;
      }

      console.log(
        `📊 Monitoring ${this.monitoredAddresses.size} user proxy addresses`
      );

      // Start WebSocket connection
      await this.connectWebSocket();

      // Set up periodic refresh of monitored addresses
      setInterval(async () => {
        await this.loadMonitoredAddresses();
      }, 60000); // Refresh every minute
    } catch (error) {
      console.error("❌ Failed to start monitoring:", error);
      throw error;
    }
  }

  /**
   * Load all user proxy addresses from copied trades
   */
  private async loadMonitoredAddresses(): Promise<void> {
    try {
      const copiedTrades = await CopiedTrade.find({
        settled: false, // Only monitor unsettled trades
      }).distinct("user_proxy_address");

      // Convert all addresses to lowercase for consistent comparison
      const newAddresses = new Set(
        copiedTrades.map((addr) => addr.toLowerCase())
      );
      const addedAddresses = [...newAddresses].filter(
        (addr) => !this.monitoredAddresses.has(addr)
      );
      const removedAddresses = [...this.monitoredAddresses].filter(
        (addr) => !newAddresses.has(addr)
      );

      if (addedAddresses.length > 0) {
        console.log(
          `➕ Added ${addedAddresses.length} new addresses to monitor:`,
          addedAddresses
        );
      }

      if (removedAddresses.length > 0) {
        console.log(
          `➖ Removed ${removedAddresses.length} addresses from monitoring:`,
          removedAddresses
        );
      }

      console.log(
        "🔍 Monitored Addresses (lowercase):",
        Array.from(newAddresses)
      );
      console.log("🔍 Original Addresses from DB:", copiedTrades);

      this.monitoredAddresses = newAddresses;
    } catch (error) {
      console.error("❌ Failed to load monitored addresses:", error);
    }
  }

  /**
   * Connect to WebSocket for real-time monitoring
   */
  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.log("🔌 Connecting to WebSocket...");

        // Try primary WebSocket URL first
        const wsUrl = this.config.websocketUrl;
        console.log(`📡 Using WebSocket URL: ${wsUrl}`);

        this.ws = new WebSocket(wsUrl);

        this.ws.on("open", () => {
          console.log("✅ WebSocket connected successfully");
          this.isConnected = true;
          this.reconnectAttempts = 0;

          // Subscribe to token transfer events for all monitored addresses
          this.subscribeToTokenTransfers();
          resolve();
        });

        this.ws.on("message", (data: WebSocket.Data) => {
          try {
            const message = JSON.parse(data.toString());
            this.handleWebSocketMessage(message);
          } catch (error) {
            console.error("❌ Failed to parse WebSocket message:", error);
          }
        });

        this.ws.on("close", (code: number, reason: string) => {
          console.log(`🔌 WebSocket closed: ${code} - ${reason}`);
          this.isConnected = false;
          this.handleReconnect();
        });

        this.ws.on("error", (error: Error) => {
          console.error("❌ WebSocket error:", error);
          this.isConnected = false;
          reject(error);
        });
      } catch (error) {
        console.error("❌ Failed to create WebSocket connection:", error);
        reject(error);
      }
    });
  }

  /**
   * Subscribe to token transfer events for monitored addresses
   */
  private subscribeToTokenTransfers(): void {
    if (!this.ws || !this.isConnected) {
      console.log("⚠️ WebSocket not connected, cannot subscribe");
      return;
    }

    // Polymarket CTF Exchange address on Polygon
    const POLYMARKET_CTF_EXCHANGE =
      "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E".toLowerCase();

    // Pad addresses to 32 bytes for topic filtering
    const padAddress = (address: string) =>
      "0x" + address.toLowerCase().substring(2).padStart(64, "0");

    const monitoredAddressesPadded = Array.from(this.monitoredAddresses).map(
      (addr) => padAddress(addr)
    );
    const polymarketCtfPadded = padAddress(POLYMARKET_CTF_EXCHANGE);

    console.log(
      "🔍 Monitored User Proxy Addresses:",
      Array.from(this.monitoredAddresses)
    );
    console.log("🏢 Polymarket CTF Exchange Address:", POLYMARKET_CTF_EXCHANGE);

    // Subscribe to IN events: FROM Polymarket CTF Exchange TO monitored addresses
    const inSubscriptionMessage = {
      id: 1,
      jsonrpc: "2.0",
      method: "eth_subscribe",
      params: [
        "logs",
        {
          topics: [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", // ERC-20 Transfer event signature
            polymarketCtfPadded, // FROM Polymarket CTF Exchange
            monitoredAddressesPadded, // TO monitored user proxy addresses
          ],
        },
      ],
    };

    // Subscribe to OUT events: FROM monitored addresses TO any address
    const outSubscriptionMessage = {
      id: 2,
      jsonrpc: "2.0",
      method: "eth_subscribe",
      params: [
        "logs",
        {
          topics: [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", // ERC-20 Transfer event signature
            monitoredAddressesPadded, // FROM monitored user proxy addresses
            null, // TO any address
          ],
        },
      ],
    };

    this.ws.send(JSON.stringify(inSubscriptionMessage));
    this.ws.send(JSON.stringify(outSubscriptionMessage));

    console.log(
      `📡 Subscribed to BUY events: FROM Polymarket CTF Exchange TO ${this.monitoredAddresses.size} user proxy addresses`
    );
    console.log(
      `📡 Subscribed to SELL events: FROM ${this.monitoredAddresses.size} user proxy addresses TO any address`
    );
  }

  /**
   * Handle incoming WebSocket messages
   */
  private async handleWebSocketMessage(message: any): Promise<void> {
    try {
      // Handle subscription confirmations (Infura JSON-RPC format)
      if (message.id === 1 && message.result) {
        console.log(
          "✅ Successfully subscribed to BUY events (Polymarket CTF → User Proxy)"
        );
        console.log(`📡 BUY Subscription ID: ${message.result}`);
        return;
      }

      if (message.id === 2 && message.result) {
        console.log(
          "✅ Successfully subscribed to SELL events (User Proxy → Any)"
        );
        console.log(`📡 SELL Subscription ID: ${message.result}`);
        return;
      }

      // Handle ERC-20 Transfer events (Infura format)
      if (message.method === "eth_subscription" && message.params?.result) {
        const result = message.params.result;
        if (
          result.topics &&
          result.topics[0] ===
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
        ) {
          // This is an ERC-20 Transfer event
          await this.processERC20Transfer(result);
        }
      }

      // Handle direct log events
      if (
        message.method === "eth_subscription" &&
        message.params?.subscription
      ) {
        const logData = message.params.result;
        if (
          logData.topics &&
          logData.topics[0] ===
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
        ) {
          await this.processERC20Transfer(logData);
        }
      }

      // Fallback: Handle any other transfer event formats
      if (
        message.type === "token_transfer" ||
        message.event === "token_transfer"
      ) {
        await this.processTokenTransfer(message);
      }
    } catch (error) {
      console.error("❌ Error handling WebSocket message:", error);
    }
  }

  /**
   * Process ERC-20 Transfer events from Infura
   */
  private async processERC20Transfer(logData: any): Promise<void> {
    try {
      // Decode ERC-20 Transfer event
      const from = "0x" + logData.topics[1].slice(26);
      const to = "0x" + logData.topics[2].slice(26);
      const amount = BigInt(logData.data);

      const POLYMARKET_CTF_EXCHANGE =
        "0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E".toLowerCase();

      // Normalize addresses for comparison (convert to lowercase)
      const fromLower = from.toLowerCase();
      const toLower = to.toLowerCase();

      const isFromMonitored = this.monitoredAddresses.has(fromLower);
      const isToMonitored = this.monitoredAddresses.has(toLower);
      const isFromPolymarketCTF = fromLower === POLYMARKET_CTF_EXCHANGE;
      const isToPolymarketCTF = toLower === POLYMARKET_CTF_EXCHANGE;

      // Convert amount to USD (USDC has 6 decimals)
      const usdAmount = Number(amount) / 1000000;

      let eventType: "BUY" | "SELL" | "OTHER" = "OTHER";
      let transactionType: string = "";
      let userAccountRole: string = "";

      // Only process transactions involving Polymarket CTF Exchange
      if (isFromPolymarketCTF || isToPolymarketCTF) {
        // BUY Event: FROM monitored user proxy address TO Polymarket CTF Exchange (user spent USDC)
        if (isFromMonitored && isToPolymarketCTF) {
          eventType = "BUY";
          transactionType = "USER BOUGHT PREDICTION";
          userAccountRole = "FROM (SPENDING USDC)";
        }
        // SELL Event: FROM Polymarket CTF Exchange TO monitored user proxy address (user received USDC)
        else if (isToMonitored && isFromPolymarketCTF) {
          eventType = "SELL";
          transactionType = "USER SOLD PREDICTION";
          userAccountRole = "TO (RECEIVING USDC)";
        }
      }

      // Log BUY and SELL events
      if (eventType === "BUY" || eventType === "SELL") {
        console.log(`🔴 ${eventType} EVENT:`, {
          user_address: eventType === "BUY" ? from : to,
          polymarket_address: eventType === "BUY" ? to : from,
          amount_usd: `$${usdAmount.toFixed(6)}`,
          transaction_hash: logData.transactionHash,
          block_number: parseInt(logData.blockNumber, 16),
        });

        // Get transaction details
        const txDetails = await this.getTransactionDetails(
          logData.transactionHash
        );
        if (txDetails) {
          console.log("📋 TX DETAILS:", {
            from: txDetails.from,
            to: txDetails.to,
            gas: txDetails.gas,
            nonce: txDetails.nonce,
          });
        }

        const transfer: TokenTransferEvent = {
          transactionHash: logData.transactionHash,
          blockNumber: parseInt(logData.blockNumber, 16),
          from: from,
          to: to,
          amount: amount.toString(),
          token: {
            address: logData.address,
            symbol: "USDC.e",
            name: "USD Coin (PoS)",
          },
          timestamp: Date.now(),
          method: "Transfer",
        };

        await this.handleOutEvent(transfer);
      }
    } catch (error) {
      console.error("❌ Error processing ERC-20 transfer:", error);
    }
  }

  /**
   * Process token transfer events and check for OUT events
   */
  private async processTokenTransfer(transferData: any): Promise<void> {
    try {
      const transfer: TokenTransferEvent = {
        transactionHash: transferData.transactionHash || transferData.tx_hash,
        blockNumber: transferData.blockNumber || transferData.block_number,
        from: transferData.from,
        to: transferData.to,
        amount: transferData.amount || transferData.value,
        token: {
          address: transferData.token?.address || transferData.token_address,
          symbol: transferData.token?.symbol || transferData.token_symbol,
          name: transferData.token?.name || transferData.token_name,
        },
        timestamp: transferData.timestamp || Date.now(),
        method: transferData.method || "Unknown",
      };

      // Check if this is an OUT event (from monitored address)
      if (this.monitoredAddresses.has(transfer.from.toLowerCase())) {
        await this.handleOutEvent(transfer);
      }
    } catch (error) {
      console.error("❌ Error processing token transfer:", error);
    }
  }

  /**
   * Handle OUT events (user selling trades)
   */
  private async handleOutEvent(transfer: TokenTransferEvent): Promise<void> {
    try {
      console.log("🔴 OUT EVENT DETECTED:", {
        user_proxy_address: transfer.from,
        transaction_hash: transfer.transactionHash,
        amount: transfer.amount,
        token: transfer.token.symbol,
        method: transfer.method,
        timestamp: new Date(transfer.timestamp).toISOString(),
        block_number: transfer.blockNumber,
      });

      // Get additional transaction details
      const txDetails = await this.getTransactionDetails(
        transfer.transactionHash
      );

      // Find related copied trades for this user
      const relatedTrades = await CopiedTrade.find({
        user_proxy_address: transfer.from.toLowerCase(),
        settled: false,
      });

      console.log("📊 Related copied trades:", {
        user_proxy_address: transfer.from,
        active_trades_count: relatedTrades.length,
        trades: relatedTrades.map((trade) => ({
          trade_id: trade.trade_id,
          market_id: trade.market_id,
          asset: trade.asset,
          direction: trade.direction,
          amount: trade.amount,
          timestamp: trade.timestamp,
        })),
      });

      // Log detailed OUT event information
      console.log("🔍 DETAILED OUT EVENT:", {
        user_proxy_address: transfer.from,
        transaction_details: txDetails,
        transfer_details: {
          from: transfer.from,
          to: transfer.to,
          amount: transfer.amount,
          token: transfer.token,
          method: transfer.method,
          block_number: transfer.blockNumber,
          timestamp: new Date(transfer.timestamp).toISOString(),
        },
        related_trades_count: relatedTrades.length,
      });

      // TODO: Implement trade settlement logic here
      // This is where you would mark trades as settled and update the database
    } catch (error) {
      console.error("❌ Error handling OUT event:", error);
    }
  }

  /**
   * Get additional transaction details from blockchain explorer API
   */
  private async getTransactionDetails(txHash: string): Promise<any> {
    try {
      // Try Infura API first
      if (this.config.apiUrl && this.config.apiKey) {
        try {
          const response = await axios.post(
            this.config.apiUrl,
            {
              jsonrpc: "2.0",
              method: "eth_getTransactionByHash",
              params: [txHash],
              id: 1,
            },
            {
              headers: {
                "Content-Type": "application/json",
              },
            }
          );

          if (response.data.result) {
            return response.data.result;
          }
        } catch (error) {
          // Silent fail, try next API
        }
      }

      // Fallback to PolygonScan API
      if (this.config.etherscanApiUrl && this.config.etherscanApiKey) {
        try {
          const response = await axios.get(this.config.etherscanApiUrl, {
            params: {
              module: "proxy",
              action: "eth_getTransactionByHash",
              txhash: txHash,
              apikey: this.config.etherscanApiKey,
            },
          });

          if (response.data.result) {
            return response.data.result;
          }
        } catch (error) {
          // Silent fail
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Handle WebSocket reconnection
   */
  private handleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error(
        "❌ Max reconnection attempts reached. Stopping monitor service."
      );
      return;
    }

    this.reconnectAttempts++;
    console.log(
      `🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${this.reconnectDelay}ms...`
    );

    setTimeout(async () => {
      try {
        await this.connectWebSocket();
      } catch (error) {
        console.error("❌ Reconnection failed:", error);
        this.handleReconnect();
      }
    }, this.reconnectDelay);
  }

  /**
   * Stop monitoring service
   */
  stopMonitoring(): void {
    console.log("🛑 Stopping monitor service...");

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.isConnected = false;
    this.monitoredAddresses.clear();
    console.log("✅ Monitor service stopped");
  }

  /**
   * Get current monitoring status
   */
  getStatus(): {
    isConnected: boolean;
    monitoredAddresses: number;
    reconnectAttempts: number;
  } {
    return {
      isConnected: this.isConnected,
      monitoredAddresses: this.monitoredAddresses.size,
      reconnectAttempts: this.reconnectAttempts,
    };
  }
}

// ===== Export functions for functional approach =====
let monitorService: MonitorService | null = null;

export const startMonitoring = async (
  config?: Partial<MonitorConfig>
): Promise<void> => {
  const defaultConfig: MonitorConfig = {
    websocketUrl:
      "wss://polygon-mainnet.infura.io/ws/v3/082ca91a34c549508e909cc3a3f70bf1", // Infura Polygon WebSocket
    apiUrl:
      "https://polygon-mainnet.infura.io/v3/082ca91a34c549508e909cc3a3f70bf1", // Infura Polygon API
    apiKey: "082ca91a34c549508e909cc3a3f70bf1", // Infura API key
    // Alternative providers (fallbacks)
    alchemyWsUrl: "wss://polygon-mainnet.g.alchemy.com/v2/demo", // Alchemy Polygon WebSocket
    infuraWsUrl:
      "wss://polygon-mainnet.infura.io/ws/v3/082ca91a34c549508e909cc3a3f70bf1", // Infura Polygon WebSocket
    // Blockchain explorer APIs
    etherscanApiUrl: "https://api.polygonscan.com/api", // PolygonScan API
    etherscanApiKey: process.env.POLYGONSCAN_API_KEY,
    ...config,
  };

  if (monitorService) {
    console.log("⚠️ Monitor service is already running");
    return;
  }

  monitorService = new MonitorService(defaultConfig);
  await monitorService.startMonitoring();
};

export const stopMonitoring = (): void => {
  if (monitorService) {
    monitorService.stopMonitoring();
    monitorService = null;
  }
};

export const getMonitoringStatus = () => {
  return monitorService ? monitorService.getStatus() : null;
};

export default MonitorService;
