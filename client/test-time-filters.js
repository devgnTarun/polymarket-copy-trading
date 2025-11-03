// Test script to verify time period filters are working
// Run with: node test-time-filters.js

const axios = require("axios");

const BASE_URL = "http://localhost:3000";

async function testTimePeriodFilters() {
  console.log("🧪 Testing Time Period Filters\n");
  console.log("=" .repeat(60));

  const periods = ["today", "weekly", "monthly", "all"];

  for (const period of periods) {
    console.log(`\n📅 Testing period: ${period.toUpperCase()}`);
    console.log("-".repeat(60));

    try {
      const response = await axios.get(
        `${BASE_URL}/api/polymarket/leaderboard`,
        {
          params: {
            limit: 10,
            sortBy: "pnl",
            period: period,
            refresh: true, // Force refresh to bypass cache
          },
        }
      );

      if (response.data.success) {
        console.log(`✅ Success: ${response.data.count} traders found`);
        
        if (response.data.data && response.data.data.length > 0) {
          console.log(`\nTop 3 Traders (${period}):`);
          response.data.data.slice(0, 3).forEach((trader, index) => {
            const username = trader.username || `Trader ${trader.address.slice(0, 6)}...`;
            const pnl = trader.totalPnl >= 0 
              ? `+$${trader.totalPnl.toLocaleString()}` 
              : `-$${Math.abs(trader.totalPnl).toLocaleString()}`;
            const categories = trader.categories ? trader.categories.join(", ") : "None";
            
            console.log(`  ${index + 1}. ${username}`);
            console.log(`     P&L: ${pnl}`);
            console.log(`     Volume: $${trader.totalVolume.toLocaleString()}`);
            console.log(`     Categories: ${categories}`);
          });
        } else {
          console.log("⚠️  No traders found for this period");
        }
      } else {
        console.log(`❌ Error: ${response.data.error}`);
      }
    } catch (error) {
      console.error(`❌ Request failed: ${error.message}`);
      if (error.response) {
        console.error(`   Status: ${error.response.status}`);
        console.error(`   Data:`, error.response.data);
      }
    }

    // Wait a bit between requests to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  console.log("\n" + "=".repeat(60));
  console.log("✅ Time period filter test complete!\n");
}

async function testCategoryFiltering() {
  console.log("\n🧪 Testing Category Detection\n");
  console.log("=" .repeat(60));

  try {
    const response = await axios.get(
      `${BASE_URL}/api/polymarket/leaderboard`,
      {
        params: {
          limit: 20,
          sortBy: "pnl",
          period: "monthly",
          refresh: true,
        },
      }
    );

    if (response.data.success && response.data.data.length > 0) {
      console.log(`\n📊 Category Distribution:`);
      console.log("-".repeat(60));

      const categoryCount = {};
      
      response.data.data.forEach((trader) => {
        const categories = trader.categories || ["None"];
        categories.forEach((cat) => {
          categoryCount[cat] = (categoryCount[cat] || 0) + 1;
        });
      });

      Object.entries(categoryCount)
        .sort((a, b) => b[1] - a[1])
        .forEach(([category, count]) => {
          console.log(`  ${category}: ${count} traders`);
        });

      console.log("\n📋 Sample Traders with Categories:");
      console.log("-".repeat(60));
      
      response.data.data.slice(0, 5).forEach((trader, index) => {
        const username = trader.username || `Trader ${trader.address.slice(0, 6)}...`;
        const categories = trader.categories ? trader.categories.join(", ") : "None";
        console.log(`  ${index + 1}. ${username}: [${categories}]`);
      });
    }
  } catch (error) {
    console.error(`❌ Request failed: ${error.message}`);
  }

  console.log("\n" + "=".repeat(60));
  console.log("✅ Category detection test complete!\n");
}

async function runAllTests() {
  console.log("\n🚀 Starting Leaderboard Filter Tests\n");
  
  // Check if server is running
  try {
    await axios.get(`${BASE_URL}/api/polymarket/leaderboard?limit=1`);
  } catch (error) {
    console.error("❌ Server is not running!");
    console.error("   Please start the development server with: npm run dev");
    process.exit(1);
  }

  await testTimePeriodFilters();
  await testCategoryFiltering();

  console.log("\n✅ All tests complete!\n");
}

// Run tests
runAllTests().catch((error) => {
  console.error("❌ Test suite failed:", error);
  process.exit(1);
});

