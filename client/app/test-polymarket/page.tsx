"use client";

import { useState } from "react";
import { TraderCard } from "@/components/polymarket/TraderCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function TestPolymarketPage() {
  const [traderAddress, setTraderAddress] = useState<string>("");
  const [activeTraders, setActiveTraders] = useState<string[]>([]);

  const handleAddTrader = () => {
    if (!traderAddress) {
      alert("Please enter a trader address");
      return;
    }

    if (!traderAddress.startsWith("0x") || traderAddress.length !== 42) {
      alert("Invalid Ethereum address format");
      return;
    }

    if (activeTraders.includes(traderAddress)) {
      alert("This trader is already added");
      return;
    }

    setActiveTraders([...activeTraders, traderAddress]);
    setTraderAddress("");
  };

  const handleRemoveTrader = (address: string) => {
    setActiveTraders(activeTraders.filter((a) => a !== address));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-100 via-pink-100 to-blue-100 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-5xl font-black mb-4">
            Polymarket Copy Trading Test
          </h1>
          <p className="text-lg text-gray-700">
            Test the Polymarket integration by adding trader addresses and monitoring their trades in real-time.
          </p>
        </div>

        {/* Add Trader Form */}
        <div className="bg-white border-4 border-black rounded-xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-8">
          <h2 className="text-2xl font-black mb-4">Add Trader to Monitor</h2>
          <div className="flex gap-4">
            <Input
              type="text"
              value={traderAddress}
              onChange={(e) => setTraderAddress(e.target.value)}
              placeholder="Enter trader wallet address (0x...)"
              className="flex-1 border-2 border-black rounded-lg"
            />
            <Button
              onClick={handleAddTrader}
              className="bg-black text-white hover:bg-gray-800 font-black rounded-lg border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
            >
              Add Trader
            </Button>
          </div>
          <div className="mt-4 text-sm text-gray-600">
            <p className="font-bold mb-2">Example trader addresses from Polymarket:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                <button
                  onClick={() => setTraderAddress("0x0000000000000000000000000000000000000000")}
                  className="text-blue-600 hover:underline font-mono"
                >
                  0x0000000000000000000000000000000000000000
                </button>
                {" "}(Replace with real address)
              </li>
            </ul>
            <p className="mt-2 text-xs">
              Visit{" "}
              <a
                href="https://polymarket.com/leaderboard"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                polymarket.com/leaderboard
              </a>
              {" "}to find real trader addresses
            </p>
          </div>
        </div>

        {/* Active Traders */}
        {activeTraders.length === 0 ? (
          <div className="bg-white border-4 border-black rounded-xl p-12 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-center">
            <p className="text-xl font-bold text-gray-500">
              No traders added yet. Add a trader address above to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activeTraders.map((address) => (
              <div key={address} className="relative">
                <button
                  onClick={() => handleRemoveTrader(address)}
                  className="absolute -top-2 -right-2 z-10 bg-red-500 text-white w-8 h-8 rounded-full border-2 border-black font-bold hover:bg-red-600 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                >
                  ×
                </button>
                <TraderCard traderAddress={address} />
              </div>
            ))}
          </div>
        )}

        {/* Instructions */}
        <div className="mt-8 bg-yellow-100 border-4 border-black rounded-xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <h3 className="text-xl font-black mb-3">📝 How to Test</h3>
          <ol className="list-decimal list-inside space-y-2 text-sm">
            <li>
              <strong>Find a trader:</strong> Visit{" "}
              <a
                href="https://polymarket.com/leaderboard"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Polymarket Leaderboard
              </a>
            </li>
            <li>
              <strong>Copy their address:</strong> Click on a trader and copy their wallet address
            </li>
            <li>
              <strong>Add to this page:</strong> Paste the address in the input above and click "Add Trader"
            </li>
            <li>
              <strong>Monitor trades:</strong> The card will show their recent trades, updating every 2 seconds
            </li>
            <li>
              <strong>Start copy trading:</strong> Enter a budget and click "Start Copy Trading"
            </li>
            <li>
              <strong>Watch the console:</strong> Open browser DevTools to see copy trade executions logged
            </li>
          </ol>
          <div className="mt-4 p-4 bg-white border-2 border-black rounded-lg">
            <p className="text-xs font-bold mb-2">⚠️ Important Notes:</p>
            <ul className="text-xs space-y-1 list-disc list-inside">
              <li>Copy trades are currently simulated (not actually executed on-chain)</li>
              <li>You need to connect your wallet to start copy trading</li>
              <li>The system polls for new trades every second in the background</li>
              <li>Budget is in USDC and represents your total allocation for copying this trader</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

