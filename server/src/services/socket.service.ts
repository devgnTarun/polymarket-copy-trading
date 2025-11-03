import WebSocket from "ws";
import { CopySession } from "../model/CopySession";
import { CopySessionDoc } from "../model/CopySession";
import { processTraderTrade } from "./copy.service";

const WS_URL = "wss://ws-live-data.polymarket.com";

let ws: WebSocket | null = null;
let monitoredTraders: Set<string> = new Set();
let isConnected = false;
let tradeCount = 0;

// Fetch active copy sessions and extract trader addresses
const fetchActiveTraders = async (): Promise<string[]> => {
  try {
    const sessions = await CopySession.find({ status: "active" });
    const traders = new Set<string>();

    sessions.forEach((session) => {
      if (session.trader_proxy_address) {
        traders.add(session.trader_proxy_address.toLowerCase());
      }
    });

    return Array.from(traders);
  } catch (error) {
    console.error("❌ Error fetching active traders:", error);
    return [];
  }
};

// Subscribe to specific trader addresses
const subscribeToTraders = async () => {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;

  const traders = await fetchActiveTraders();

  // Update monitored traders set
  monitoredTraders.clear();
  traders.forEach((trader) => monitoredTraders.add(trader));

  if (traders.length > 0) {
    console.log(`📡 Monitoring ${traders.length} traders`);
  }
};

// Refresh trader list every 2 minutes
const startTraderRefresh = () => {
  setInterval(async () => {
    if (isConnected) {
      await subscribeToTraders();
    }
  }, 2 * 60 * 1000); // 2 minutes
};

export async function connect() {
  if (!ws) {
    ws = new WebSocket(WS_URL);
  }

  ws.onopen = async () => {
    console.log("✅ Connected to Polymarket WebSocket");
    isConnected = true;

    // Subscribe to ALL trades (no wallet filter)
    const subscribeMessage = {
      action: "subscribe",
      subscriptions: [
        {
          topic: "activity",
          type: "trades",
        },
      ],
    };

    if (ws) {
      ws.send(JSON.stringify(subscribeMessage));
    }

    console.log("📡 Subscribed to Polymarket trades");

    // Initial trader subscription
    await subscribeToTraders();

    // Start periodic trader refresh
    startTraderRefresh();

    // Auto heartbeat every 10 sec
    setInterval(() => ws && ws.readyState === 1 && ws.send("PING"), 10000);
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data.toString());

      if (data.topic === "activity" && data.type === "trades") {
        tradeCount++;
        const trade = data.payload;

        // Show trade count every 100 trades to confirm we're receiving data
        if (tradeCount % 100 === 0) {
          // console.log(`📊 Total trades received: ${tradeCount}`);
        }

        // Check various wallet fields for a match (like your working code)
        const traderAddress = trade.proxyWallet?.toLowerCase();

        // Check if this trade is from one of our monitored traders
        const walletMatch =
          traderAddress && monitoredTraders.has(traderAddress);

        if (walletMatch) {
          console.log(
            `🔥 TARGET TRADE DETECTED - ${trade.side} ${trade.size} @ ${trade.price}`
          );

          console.log("trade", trade);
          // Process the trade for copy trading
          processTraderTrade(trade, traderAddress).catch((error) => {
            console.error("❌ Error processing trader trade:", error);
          });
        }
      }
    } catch (err) {
      // ignore PING/PONG or non-JSON messages
    }
  };

  ws.onclose = () => {
    console.log("⚠ Disconnected — retrying in 3 seconds...");
    isConnected = false;
    setTimeout(connect, 3000);
  };

  ws.onerror = (err) => console.error("❌ WebSocket error:", err.message);
}

export function disconnect() {
  if (ws) {
    ws.close();
    ws = null;
    isConnected = false;
  }
}

export function getConnectionStatus(): boolean {
  return isConnected && ws?.readyState === WebSocket.OPEN;
}
