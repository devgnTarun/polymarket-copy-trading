"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

/**
 * Simple Copy Trading Test Page
 *
 * This page lets you test the basic copy trading flow:
 * 1. Enter leader address (Account A)
 * 2. Enter follower private key (Account B - for testing only!)
 * 3. Click "Start Following"
 * 4. Place a trade with Account A on Polymarket
 * 5. Watch it get copied to Account B automatically
 */
export default function TestCopyTradingPage() {
  const [leaderAddress, setLeaderAddress] = useState("");
  const [followerPrivateKey, setFollowerPrivateKey] = useState("");
  const [followerAddress, setFollowerAddress] = useState("");
  const [isFollowing, setIsFollowing] = useState(false);
  const [status, setStatus] = useState("");
  const [leaderTrades, setLeaderTrades] = useState<any[]>([]);
  const [copiedTrades, setCopiedTrades] = useState<any[]>([]);

  // Poll for new trades when following
  useEffect(() => {
    if (!isFollowing) return;

    const interval = setInterval(async () => {
      try {
        // Fetch leader's latest trades
        const response = await fetch(
          `/api/polymarket/trades/${leaderAddress}?limit=5`
        );
        const trades = await response.json();

        if (trades.length > 0) {
          setLeaderTrades(trades);

          // Check if there's a new trade we haven't copied yet
          const latestTrade = trades[0];
          const alreadyCopied = copiedTrades.some(
            (t) => t.transactionHash === latestTrade.transactionHash
          );

          if (!alreadyCopied) {
            setStatus(`🔔 New trade detected! Copying...`);
            await copyTrade(latestTrade);
          }
        }
      } catch (error) {
        console.error("Error polling trades:", error);
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(interval);
  }, [isFollowing, leaderAddress, copiedTrades]);

  const copyTrade = async (trade: any) => {
    try {
      setStatus(
        `📋 Copying trade: ${trade.side} ${trade.size} shares @ $${(
          trade.price * 100
        ).toFixed(0)}¢`
      );

      // Get the token ID (could be asset_id or asset)
      const tokenId = trade.asset_id || trade.asset;

      if (!tokenId) {
        setStatus(`❌ Error: No token ID found in trade data`);
        console.error("Trade data:", trade);
        alert(`❌ Error: Trade data missing token ID`);
        return;
      }

      console.log("Copying trade:", {
        tokenId,
        side: trade.side,
        size: trade.size,
        price: trade.price,
        market: trade.title,
      });

      setStatus(`📋 Placing order on Polymarket...`);

      // Place the same order for the follower
      const response = await fetch("/api/polymarket/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userAddress: followerAddress,
          privateKey: followerPrivateKey,
          tokenId: tokenId,
          side: trade.side,
          size: trade.size,
          price: trade.price,
          orderType: "limit",
        }),
      });

      const result = await response.json();

      if (result.success) {
        setStatus(`✅ Trade copied successfully! Order ID: ${result.orderId}`);
        setCopiedTrades([...copiedTrades, trade]);

        // Show success notification
        alert(
          `✅ Trade copied!\n\nLeader: ${trade.side} ${trade.size} shares\nFollower Order: ${result.orderId}`
        );
      } else {
        setStatus(`❌ Failed to copy trade: ${result.error}`);
        alert(`❌ Copy failed: ${result.error}`);
      }
    } catch (error: any) {
      setStatus(`❌ Error: ${error.message}`);
      console.error("Error copying trade:", error);
    }
  };

  const handleStartFollowing = async () => {
    if (!leaderAddress || !followerPrivateKey) {
      alert("Please enter both leader address and follower private key");
      return;
    }

    setStatus("🔄 Setting up copy trading...");

    try {
      // Derive follower address from private key
      const { ethers } = await import("ethers");
      const wallet = new ethers.Wallet(followerPrivateKey);
      setFollowerAddress(wallet.address);

      // Check if follower account is ready
      setStatus("🔍 Checking if follower account is set up on Polymarket...");

      const checkResponse = await fetch(
        `/api/polymarket/check-account?address=${wallet.address}`
      );
      const accountStatus = await checkResponse.json();

      console.log("Account status:", accountStatus);

      if (!accountStatus.isReady) {
        setStatus("❌ Follower account not ready");
        alert(
          `❌ Account Not Ready\n\n` +
            `The follower wallet needs to be set up on Polymarket first.\n\n` +
            `Steps:\n` +
            `1. Go to https://polymarket.com\n` +
            `2. Connect wallet: ${wallet.address}\n` +
            `3. Place at least one trade (even $1)\n` +
            `4. Wait for confirmation\n` +
            `5. Then try again\n\n` +
            `Current status:\n` +
            `- Has profile: ${accountStatus.hasProfile ? "✅" : "❌"}\n` +
            `- Has trades: ${accountStatus.hasTrades ? "✅" : "❌"}`
        );
        return;
      }

      setStatus("✅ Follower account is ready!");

      // Fetch initial trades
      const response = await fetch(
        `/api/polymarket/trades/${leaderAddress}?limit=5`
      );
      const trades = await response.json();

      setLeaderTrades(trades);
      setIsFollowing(true);
      setStatus(
        `✅ Now following ${leaderAddress.slice(0, 6)}...${leaderAddress.slice(
          -4
        )}`
      );

      alert(
        `✅ Copy trading started!\n\nLeader: ${leaderAddress}\nFollower: ${wallet.address}\n\nPlace a trade with the leader account to test.`
      );
    } catch (error: any) {
      setStatus(`❌ Error: ${error.message}`);
      alert(`Error: ${error.message}`);
    }
  };

  const handleStopFollowing = () => {
    setIsFollowing(false);
    setStatus("⏸️ Stopped following");
    setLeaderTrades([]);
    setCopiedTrades([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-black mb-2">Copy Trading Test</h1>
          <p className="text-gray-600">
            Test the basic copy trading flow with two Polymarket accounts
          </p>
        </div>

        {/* Setup Card */}
        <Card className="p-6 mb-6 border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <h2 className="text-2xl font-bold mb-4">Setup</h2>

          <div className="space-y-4">
            <div>
              <label className="block font-bold mb-2">
                Leader Address (Account A)
              </label>
              <Input
                placeholder="0x..."
                value={leaderAddress}
                onChange={(e) => setLeaderAddress(e.target.value)}
                disabled={isFollowing}
                className="border-2 border-black rounded-xl"
              />
              <p className="text-sm text-gray-600 mt-1">
                The trader you want to copy
              </p>
            </div>

            <div>
              <label className="block font-bold mb-2">
                Follower Private Key (Account B - TEST ONLY!)
              </label>
              <Input
                type="password"
                placeholder="0x..."
                value={followerPrivateKey}
                onChange={(e) => setFollowerPrivateKey(e.target.value)}
                disabled={isFollowing}
                className="border-2 border-black rounded-xl"
              />
              <p className="text-sm text-red-600 mt-1">
                ⚠️ For testing only! Never use real private keys in production.
              </p>
            </div>

            {followerAddress && (
              <div className="p-4 bg-blue-50 border-2 border-blue-500 rounded-xl">
                <p className="font-bold">Follower Address:</p>
                <p className="font-mono text-sm">{followerAddress}</p>
              </div>
            )}

            <div className="flex gap-4">
              {!isFollowing ? (
                <Button
                  onClick={handleStartFollowing}
                  className="bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                >
                  Start Following
                </Button>
              ) : (
                <Button
                  onClick={handleStopFollowing}
                  className="bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                >
                  Stop Following
                </Button>
              )}
            </div>

            {status && (
              <div className="p-4 bg-gray-100 border-2 border-black rounded-xl">
                <p className="font-bold">Status:</p>
                <p>{status}</p>
              </div>
            )}
          </div>
        </Card>

        {/* Leader Trades */}
        {isFollowing && (
          <Card className="p-6 mb-6 border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <h2 className="text-2xl font-bold mb-4">
              Leader's Recent Trades
              {isFollowing && (
                <span className="ml-2 text-sm text-green-600">
                  🔄 Polling every 2 seconds
                </span>
              )}
            </h2>

            {leaderTrades.length === 0 ? (
              <p className="text-gray-600">
                No trades yet. Place a trade with the leader account.
              </p>
            ) : (
              <div className="space-y-2">
                {leaderTrades.map((trade, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-white border-2 border-black rounded-xl"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-bold">{trade.title}</p>
                        <p className="text-sm text-gray-600">
                          {trade.side} {trade.size} shares @ $
                          {(trade.price * 100).toFixed(0)}¢
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">
                          {new Date(
                            trade.timestamp * 1000
                          ).toLocaleTimeString()}
                        </p>
                        {copiedTrades.some(
                          (t) => t.transactionHash === trade.transactionHash
                        ) && (
                          <span className="text-green-600 font-bold">
                            ✅ Copied
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Instructions */}
        <Card className="p-6 border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <h2 className="text-2xl font-bold mb-4">How to Test</h2>
          <ol className="list-decimal list-inside space-y-2">
            <li>
              Create two Polymarket accounts (or use existing test accounts)
            </li>
            <li>Enter the leader's address (Account A) above</li>
            <li>Enter the follower's private key (Account B) above</li>
            <li>Click "Start Following"</li>
            <li>Go to Polymarket and place a trade with Account A</li>
            <li>
              Watch this page - it will detect the trade and copy it to Account
              B
            </li>
            <li>Check Account B on Polymarket to see the copied order</li>
          </ol>

          <div className="mt-4 p-4 bg-yellow-50 border-2 border-yellow-500 rounded-xl">
            <p className="font-bold">⚠️ Important Notes:</p>
            <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
              <li>This is for testing only - never use real private keys</li>
              <li>Make sure both accounts have USDC on Polygon</li>
              <li>The follower needs to approve USDC spending first</li>
              <li>
                Polling happens every 2 seconds (not real-time WebSocket yet)
              </li>
              <li>Orders are placed as limit orders at the same price</li>
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
}
