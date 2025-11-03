import { connectToDatabase } from "./config/database";
import express from "express";

import { stopMonitoring } from "./services/monitor.service";

import { connect, getConnectionStatus } from "./services/socket.service";

const PORT = process.env.PORT || 5000;
connectToDatabase();
const app = express();

// Middleware
app.use(express.json());

// Socket-based copy trading system
let isSocketCopyTradingActive = false;

export const startSocketCopyTrading = async (): Promise<void> => {
  try {
    if (isSocketCopyTradingActive) {
      console.log("⚠ Socket copy trading is already active");
      return;
    }

    console.log("🚀 Starting Socket-based Copy Trading System...");

    // Connect to WebSocket
    await connect();

    // Wait a moment for connection to establish
    await new Promise((resolve) => setTimeout(resolve, 2000));

    if (getConnectionStatus()) {
      isSocketCopyTradingActive = true;
      console.log("✅ Socket Copy Trading System started successfully!");
      console.log("📡 Monitoring traders via WebSocket");
      console.log("🔄 Trader list refreshes every 2 minutes");
    } else {
      throw new Error("Failed to establish WebSocket connection");
    }
  } catch (error) {
    console.error("❌ Failed to start Socket Copy Trading System:", error);
    throw error;
  }
};

app.listen(PORT, async () => {
  console.log(`Server is running on port ${PORT}`);
  // Auto-start the copy trading system
  try {
    await startSocketCopyTrading();
  } catch (error) {
    console.error("❌ Failed to auto-start copy trading system:", error);
  }

  // Add graceful shutdown
  process.on("SIGINT", () => {
    console.log("🛑 Shutting down gracefully...");
    stopMonitoring();
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    console.log("🛑 Shutting down gracefully...");
    stopMonitoring();
    process.exit(0);
  });
});

// 0xd4b6914d2994512d25aef4624938725582a7c6838bcb98f23868569e94922b2d
// getPublicKeys(ENV.PRIVATE_KEY);
