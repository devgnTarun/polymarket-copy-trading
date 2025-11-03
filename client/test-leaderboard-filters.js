// Test script to check the leaderboard filters
const axios = require("axios");

async function testLeaderboardFilters() {
  console.log("Testing Polymarket Leaderboard Filters...\n");

  const periods = ["today", "weekly", "monthly", "all"];

  for (const period of periods) {
    try {
      console.log(`\n${"=".repeat(60)}`);
      console.log(`Testing period: ${period.toUpperCase()}`);
      console.log("=".repeat(60));

      const response = await axios.get(
        "http://localhost:3001/api/polymarket/leaderboard",
        {
          params: {
            limit: 5,
            sortBy: "pnl",
            period: period,
          },
          timeout: 60000,
        }
      );

      console.log(`\n✅ Success: ${response.data.success}`);
      console.log(`Count: ${response.data.count}`);

      if (response.data.data && response.data.data.length > 0) {
        console.log(`\nTop 5 Traders (${period}):`);
        response.data.data.forEach((trader, index) => {
          console.log(
            `${index + 1}. ${trader.username || "Unknown"} - P&L: $${trader.totalPnl.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
          );
        });
      } else {
        console.log("❌ No traders found");
      }
    } catch (error) {
      console.error(`\n❌ Error for period ${period}:`, error.message);
    }
  }

  // Test search functionality (client-side)
  console.log(`\n${"=".repeat(60)}`);
  console.log("Testing Search Functionality (Client-Side)");
  console.log("=".repeat(60));
  console.log(
    "\nNote: Search is implemented client-side in the dashboard."
  );
  console.log("Try searching for trader names like:");
  console.log('  - "bossoskil"');
  console.log('  - "Dillius"');
  console.log('  - "0x0d3b" (address search)');
}

testLeaderboardFilters();

