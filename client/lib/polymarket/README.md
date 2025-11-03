# Polymarket Copy Trading Integration

This directory contains the complete integration for Polymarket copy trading functionality.

## Overview

The system allows users to automatically copy trades from successful Polymarket traders in real-time. It polls the Polymarket API every second to detect new trades and executes proportional copy trades based on user-defined budgets.

## Architecture

### Core Components

1. **Types** (`types.ts`)
   - TypeScript interfaces for Polymarket data structures
   - Trade, Activity, Profile, and Configuration types

2. **API Client** (`api.ts`)
   - Wrapper around Polymarket Data API
   - Methods to fetch trader data, trades, and activity
   - Statistics calculation utilities

3. **Copy Trading Service** (`copy-trading.ts`)
   - Manages active copy trading sessions
   - Polls for new trades every second
   - Executes copy trades based on configuration
   - Singleton service that runs in the background

4. **React Hooks** (`hooks.ts`)
   - `useTraderProfile` - Fetch trader profile and stats
   - `useTraderTrades` - Fetch trader's trade history
   - `useCopyTrading` - Start/stop copy trading
   - `useRealtimeTrades` - Poll for new trades in real-time

5. **API Routes**
   - `/api/polymarket/trader/[address]` - Get trader profile
   - `/api/polymarket/trades/[address]` - Get trader's trades
   - `/api/polymarket/copy-trade/start` - Start copy trading
   - `/api/polymarket/copy-trade/stop` - Stop copy trading

## How It Works

### 1. Fetching Trader Data

```typescript
import { PolymarketAPI } from '@/lib/polymarket';

// Get trader profile with stats and recent trades
const profile = await PolymarketAPI.getTraderProfile('0x...');

// Get trader's trades
const trades = await PolymarketAPI.getUserTrades('0x...', 50);

// Get new trades since a timestamp
const newTrades = await PolymarketAPI.getNewTrades('0x...', timestamp);
```

### 2. Starting Copy Trading

```typescript
import { copyTradingService } from '@/lib/polymarket';

const config = {
  traderAddress: '0x...', // Trader to copy
  userAddress: '0x...', // Your wallet address
  budget: 1000, // Total budget in USDC
  isActive: true,
  lastProcessedTimestamp: Date.now() / 1000,
  copyRatio: 0.1, // Copy 10% of trader's position size
};

copyTradingService.startCopyTrading(config, (execution) => {
  console.log('New copy trade executed:', execution);
});
```

### 3. Using React Hooks

```typescript
import { useTraderProfile, useCopyTrading } from '@/lib/polymarket';

function TraderPage() {
  const { profile, loading } = useTraderProfile('0x...');
  const { startCopyTrading, stopCopyTrading } = useCopyTrading();

  const handleStartCopy = async () => {
    await startCopyTrading('0x...', userAddress, 1000, 0.1);
  };

  return (
    <div>
      {profile && (
        <div>
          <h1>{profile.name}</h1>
          <p>Total Trades: {profile.stats.totalTrades}</p>
          <button onClick={handleStartCopy}>Start Copy Trading</button>
        </div>
      )}
    </div>
  );
}
```

## Polymarket API Endpoints Used

### 1. GET /trades
- **URL**: `https://data-api.polymarket.com/trades`
- **Purpose**: Get trades from all markets and users
- **Parameters**:
  - `user`: Wallet address (0x-prefixed, 40 hex chars)
  - `limit`: Number of trades (0-10000, default: 100)
  - `offset`: Pagination offset (0-10000, default: 0)
  - `side`: Filter by BUY or SELL

### 2. GET /activity
- **URL**: `https://data-api.polymarket.com/activity`
- **Purpose**: Get user activity (trades, splits, merges, etc.)
- **Parameters**:
  - `user`: Wallet address (required)
  - `limit`: Number of activities (0-500, default: 100)
  - `offset`: Pagination offset (0-10000, default: 0)
  - `type`: Filter by activity type (TRADE, SPLIT, MERGE, etc.)

## Data Structures

### PolymarketTrade
```typescript
{
  proxyWallet: string;      // Trader's wallet address
  side: "BUY" | "SELL";     // Trade direction
  asset: string;            // Token ID
  conditionId: string;      // Market identifier
  size: number;             // Trade size in tokens
  price: number;            // Price (0-1 range)
  timestamp: number;        // Unix timestamp
  title: string;            // Market title
  outcome: string;          // What they bet on
  transactionHash: string;  // On-chain tx hash
}
```

### CopyTradeConfig
```typescript
{
  traderAddress: string;         // Trader to copy
  userAddress: string;           // User's wallet
  budget: number;                // Total budget in USDC
  isActive: boolean;             // Is copy trading active
  lastProcessedTimestamp: number; // Last trade processed
  copyRatio: number;             // % of trader's position (0-1)
}
```

## Copy Trading Logic

1. **Polling**: Every second, check for new trades from the trader
2. **Detection**: Compare timestamps to find trades newer than `lastProcessedTimestamp`
3. **Calculation**: Calculate copy trade size based on:
   - Original trade value = `size * price`
   - Copy trade value = `original value * copyRatio`
   - Copy trade size = `copy value / price`
4. **Validation**: Check if budget is sufficient
5. **Execution**: Place the copy trade (TODO: integrate with Polymarket CLOB API)
6. **Update**: Update `lastProcessedTimestamp` to prevent duplicate processing

## TODO: Trade Execution

Currently, the system detects new trades and calculates the appropriate copy trade size, but **does not actually execute trades on Polymarket**. To complete the implementation:

1. **Integrate Polymarket CLOB API**:
   - Use the CLOB API to place orders
   - Requires signing orders with the user's private key
   - See: https://docs.polymarket.com/developers/CLOB/endpoints

2. **Wallet Integration**:
   - Use the user's connected wallet (via Privy) to sign orders
   - Handle approval for USDC spending
   - Manage gas fees on Polygon

3. **Order Management**:
   - Submit signed orders to Polymarket
   - Monitor order status
   - Handle partial fills and cancellations

4. **Risk Management**:
   - Implement position limits
   - Add stop-loss functionality
   - Track total exposure across all copy trades

## Testing

To test the integration:

1. **Get a Polymarket trader address**:
   - Visit https://polymarket.com/leaderboard
   - Find a trader and copy their wallet address

2. **Test API endpoints**:
   ```bash
   # Get trader profile
   curl http://localhost:3000/api/polymarket/trader/0x...
   
   # Get trader's trades
   curl http://localhost:3000/api/polymarket/trades/0x...
   ```

3. **Test copy trading**:
   ```bash
   # Start copy trading
   curl -X POST http://localhost:3000/api/polymarket/copy-trade/start \
     -H "Content-Type: application/json" \
     -d '{
       "traderAddress": "0x...",
       "userAddress": "0x...",
       "budget": 100,
       "copyRatio": 0.1
     }'
   ```

## Environment Variables

No environment variables are required for the basic integration. However, for production:

- `POLYMARKET_API_KEY` - If Polymarket requires API authentication
- `POLYGON_RPC_URL` - For on-chain interactions
- `DATABASE_URL` - To persist copy trade configurations

## Notes

- The Polymarket Data API is public and doesn't require authentication
- Trades are returned in descending order by timestamp (most recent first)
- The API has rate limits (check Polymarket docs for current limits)
- This is a DApp with no database, so copy trade configs are stored in memory
- For production, you'll want to persist configs in a database or local storage

## Resources

- [Polymarket Documentation](https://docs.polymarket.com/)
- [Polymarket Data API](https://docs.polymarket.com/developers/misc-endpoints/data-api-activity)
- [Polymarket CLOB API](https://docs.polymarket.com/developers/CLOB/endpoints)
- [Polygon Network](https://polygon.technology/)

