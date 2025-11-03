"use client";

import { useState } from "react";
import { useTraderProfile, useCopyTrading, useRealtimeTrades } from "@/lib/polymarket/hooks";
import { useWallets } from "@privy-io/react-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface TraderCardProps {
  traderAddress: string;
}

export function TraderCard({ traderAddress }: TraderCardProps) {
  const { profile, loading, error } = useTraderProfile(traderAddress);
  const { trades: realtimeTrades, lastUpdate } = useRealtimeTrades(traderAddress, 2000); // Poll every 2 seconds
  const { startCopyTrading, stopCopyTrading, isStarting, isStopping } = useCopyTrading();
  const { wallets } = useWallets();

  const [budget, setBudget] = useState<string>("100");
  const [isCopying, setIsCopying] = useState(false);

  const userAddress = wallets[0]?.address;

  const handleStartCopy = async () => {
    if (!userAddress) {
      alert("Please connect your wallet first");
      return;
    }

    const budgetAmount = parseFloat(budget);
    if (isNaN(budgetAmount) || budgetAmount <= 0) {
      alert("Please enter a valid budget amount");
      return;
    }

    try {
      await startCopyTrading(traderAddress, userAddress, budgetAmount, 0.1);
      setIsCopying(true);
      alert("Copy trading started successfully!");
    } catch (err) {
      alert("Failed to start copy trading");
    }
  };

  const handleStopCopy = async () => {
    if (!userAddress) return;

    try {
      await stopCopyTrading(traderAddress, userAddress);
      setIsCopying(false);
      alert("Copy trading stopped");
    } catch (err) {
      alert("Failed to stop copy trading");
    }
  };

  if (loading) {
    return (
      <div className="bg-white border-4 border-black rounded-xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        <p className="font-bold">Loading trader data...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="bg-white border-4 border-black rounded-xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        <p className="font-bold text-red-600">Error loading trader: {error}</p>
      </div>
    );
  }

  return (
    <div className="bg-white border-4 border-black rounded-xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
      {/* Trader Info */}
      <div className="mb-6">
        <div className="flex items-center gap-4 mb-4">
          {profile.profileImage && (
            <img
              src={profile.profileImage}
              alt={profile.name || "Trader"}
              className="w-16 h-16 rounded-full border-2 border-black"
            />
          )}
          <div>
            <h3 className="text-2xl font-black">{profile.name || profile.pseudonym || "Anonymous Trader"}</h3>
            <p className="text-sm text-gray-600 font-mono">
              {profile.address.slice(0, 6)}...{profile.address.slice(-4)}
            </p>
          </div>
        </div>

        {profile.bio && <p className="text-sm text-gray-700 mb-4">{profile.bio}</p>}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="bg-gray-50 border-2 border-black rounded-lg p-3">
            <p className="text-xs text-gray-600 font-bold mb-1">Total Trades</p>
            <p className="text-xl font-black">{profile.stats.totalTrades}</p>
          </div>
          <div className="bg-gray-50 border-2 border-black rounded-lg p-3">
            <p className="text-xs text-gray-600 font-bold mb-1">Total Volume</p>
            <p className="text-xl font-black">${profile.stats.totalVolume.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Real-time Trades */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-lg font-black">Recent Trades</h4>
          <p className="text-xs text-gray-500">
            Updated: {new Date(lastUpdate).toLocaleTimeString()}
          </p>
        </div>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {realtimeTrades.slice(0, 5).map((trade, idx) => (
            <div
              key={idx}
              className="bg-gray-50 border-2 border-black rounded-lg p-3 text-sm"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold">{trade.title}</span>
                <span
                  className={`px-2 py-1 rounded font-bold ${
                    trade.side === "BUY" ? "bg-green-200 text-green-800" : "bg-red-200 text-red-800"
                  }`}
                >
                  {trade.side}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-600">
                <span>{trade.outcome}</span>
                <span>
                  {trade.size.toFixed(0)} @ ${(trade.price * 100).toFixed(0)}¢
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Copy Trading Controls */}
      <div className="border-t-2 border-black pt-4">
        {!isCopying ? (
          <div>
            <label className="block text-sm font-bold mb-2">Budget (USDC)</label>
            <Input
              type="number"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Enter budget amount"
              className="mb-4 border-2 border-black rounded-lg"
            />
            <Button
              onClick={handleStartCopy}
              disabled={isStarting || !userAddress}
              className="w-full bg-black text-white hover:bg-gray-800 font-black rounded-lg border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
            >
              {isStarting ? "Starting..." : "Start Copy Trading"}
            </Button>
          </div>
        ) : (
          <div>
            <div className="bg-green-100 border-2 border-green-600 rounded-lg p-3 mb-4">
              <p className="text-sm font-bold text-green-800">
                ✓ Copy trading active with ${budget} budget
              </p>
            </div>
            <Button
              onClick={handleStopCopy}
              disabled={isStopping}
              className="w-full bg-red-500 text-white hover:bg-red-600 font-black rounded-lg border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
            >
              {isStopping ? "Stopping..." : "Stop Copy Trading"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

