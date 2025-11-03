#!/usr/bin/env node

/**
 * Simple worker scheduler for copy trading
 * Runs the worker API every 2 seconds
 */

const https = require("https");
const http = require("http");

const WORKER_URL =
  process.env.WORKER_URL || "http://localhost:3000/api/copy-trade/worker";
const INTERVAL_MS = 2000; // 2 seconds

console.log(`🚀 Starting copy trading worker scheduler`);
console.log(`📡 Worker URL: ${WORKER_URL}`);
console.log(`⏰ Interval: ${INTERVAL_MS}ms`);

function callWorker() {
  const url = new URL(WORKER_URL);
  const client = url.protocol === "https:" ? https : http;

  const req = client.request(
    url,
    {
      method: "GET",
      timeout: 10000,
    },
    (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        const result = JSON.parse(data || "{}");
        if (result.success) {
          console.log(
            `✅ Worker executed successfully at ${new Date().toISOString()}`
          );
        } else {
          console.error(`❌ Worker failed:`, result.error);
        }
      });
    }
  );

  req.on("error", (err) => {
    console.error(`❌ Worker request failed:`, err.message);
  });

  req.on("timeout", () => {
    console.error(`⏰ Worker request timed out`);
    req.destroy();
  });

  req.end();
}

// Start the worker immediately
callWorker();

// Then run every 2 seconds
setInterval(callWorker, INTERVAL_MS);

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n🛑 Stopping worker scheduler...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\n🛑 Stopping worker scheduler...");
  process.exit(0);
});
