"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useTraderProfile,
  useTraderTrades,
  useCopyTrading,
  useTradesWithPnl,
  useTotalPnl,
} from "@/lib/polymarket/hooks";
import { getTraderById } from "@/lib/polymarket/featured-traders";
import { useWallets } from "@privy-io/react-auth";
import { useState, useEffect } from "react";
import { CopyTradingModal } from "@/components/polymarket/CopyTradingModal";

export default function TraderDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const { wallets } = useWallets();
  const [isCopying, setIsCopying] = useState(false);
  const [showCopyModal, setShowCopyModal] = useState(false);

  // Get trader info from featured traders
  const traderInfo = getTraderById(params.id);
  const traderAddress = traderInfo?.address || params.id;

  const userAddress = wallets[0]?.address;

  // Fetch real Polymarket data
  const { profile, loading: profileLoading } = useTraderProfile(traderAddress);
  const { trades, loading: tradesLoading } = useTraderTrades(traderAddress, 50);
  const { stopCopyTrading, isStopping } = useCopyTrading();

  // Fetch trades with P&L (if user is connected)
  const { trades: tradesWithPnl, loading: pnlLoading } = useTradesWithPnl(
    traderAddress,
    userAddress || null,
    50
  );

  // Get user's total P&L for this trader
  const { pnlData } = useTotalPnl(traderAddress, userAddress || null);

  // Use trades with P&L if available, otherwise use regular trades
  const displayTrades =
    userAddress && tradesWithPnl.length > 0 ? tradesWithPnl : trades;

  const handleStopCopying = async () => {
    if (!userAddress) return;

    try {
      await stopCopyTrading(traderAddress, userAddress);
      setIsCopying(false);
      alert("Stopped copying trader");
    } catch (err) {
      alert("Failed to stop copying");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-2 sm:p-4 md:p-8">
      <div className="w-full max-w-7xl mx-auto backdrop-blur-xl bg-white/30 border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
        {/* Header - same as main page */}
        <header className="border-b-4 border-black p-4 sm:p-6 bg-white/40 backdrop-blur-md">
          <div className="flex justify-between items-center gap-4">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight">
              ZEITGEIST
            </h1>

            <span className="hidden lg:block text-xs sm:text-sm font-bold">
              Copy Trade Polymarket's Biggest Whales for Free
            </span>

            <div className="hidden sm:flex items-center gap-3">
              <Button
                variant="outline"
                className="rounded-xl border-2 border-black font-bold shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-transparent"
              >
                Connect Wallet
              </Button>
              <Button
                variant="outline"
                className="rounded-xl border-2 border-black font-bold shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-transparent"
              >
                Settings
              </Button>
            </div>
          </div>
        </header>

        <div className="p-4 sm:p-6">
          {/* Back button and trader info header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => router.back()}
              className="mb-4 font-bold hover:bg-black/10 rounded-xl"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              Back
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center text-2xl">
                  {traderInfo?.avatar || "👤"}
                </div>
                <div>
                  <h2 className="text-2xl font-black">
                    {profileLoading
                      ? "Loading..."
                      : profile?.name ||
                        profile?.pseudonym ||
                        traderInfo?.name ||
                        "Trader"}
                  </h2>
                  <p className="text-gray-600 font-bold font-mono text-sm">
                    {traderAddress.slice(0, 6)}...{traderAddress.slice(-4)}
                  </p>
                </div>
              </div>

              <Button
                onClick={() => setShowCopyModal(true)}
                className="bg-black hover:bg-gray-800 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] h-12 px-6"
              >
                <Copy className="mr-2 h-5 w-5" />
                Copy Trade
              </Button>
            </div>

            {/* Stats cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <p className="text-sm text-gray-600 font-bold mb-1">
                  Total Trades
                </p>
                <p className="text-xl font-black">
                  {profileLoading ? "..." : profile?.stats.totalTrades || 0}
                </p>
              </div>
              <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <p className="text-sm text-gray-600 font-bold mb-1">
                  Total Volume
                </p>
                <p className="text-xl font-black">
                  {profileLoading
                    ? "..."
                    : `$${profile?.stats.totalVolume.toFixed(2) || "0.00"}`}
                </p>
              </div>
              {userAddress && pnlData && (
                <>
                  <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    <p className="text-sm text-gray-600 font-bold mb-1">
                      Total P&L
                    </p>
                    <p
                      className={`text-xl font-black ${
                        pnlData.totalPnl >= 0
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {pnlData.totalPnl >= 0 ? "+" : ""}$
                      {pnlData.totalPnl.toFixed(2)}
                    </p>
                  </div>
                  <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    <p className="text-sm text-gray-600 font-bold mb-1">ROI</p>
                    <p
                      className={`text-xl font-black ${
                        pnlData.roi >= 0 ? "text-green-600" : "text-red-600"
                      }`}
                    >
                      {pnlData.roi >= 0 ? "+" : ""}
                      {pnlData.roi.toFixed(1)}%
                    </p>
                  </div>
                </>
              )}
              {!userAddress && (
                <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <p className="text-sm text-gray-600 font-bold mb-1">
                    Last Trade
                  </p>
                  <p className="text-xl font-black">
                    {profileLoading || !profile?.stats.lastTradeTimestamp
                      ? "..."
                      : new Date(
                          profile.stats.lastTradeTimestamp * 1000
                        ).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Trade log section */}
          <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
            {/* Tabs */}
            <div className="border-b-4 border-black p-4 bg-white/40">
              <Tabs defaultValue="positions" className="w-full">
                <TabsList className="bg-white/50 border-2 border-black rounded-xl p-1">
                  <TabsTrigger
                    value="positions"
                    className="rounded-lg data-[state=active]:bg-black data-[state=active]:text-white font-bold"
                  >
                    Positions
                  </TabsTrigger>
                  <TabsTrigger
                    value="activity"
                    className="rounded-lg data-[state=active]:bg-black data-[state=active]:text-white font-bold"
                  >
                    Activity
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Filters */}
            <div className="p-4 border-b-4 border-black flex flex-wrap gap-3 items-center">
              <Button
                variant="outline"
                className="rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                Active
              </Button>
              <Button
                variant="ghost"
                className="rounded-xl font-bold hover:bg-black/10"
              >
                Closed
              </Button>
              <Input
                placeholder="Search positions"
                className="flex-1 min-w-[200px] rounded-xl border-2 border-black font-bold"
              />
              <Button
                variant="outline"
                className="rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                Profit/Loss
              </Button>
            </div>

            {/* Table header */}
            <div className="grid grid-cols-12 gap-4 p-4 border-b-2 border-black bg-gray-50 text-xs font-bold text-gray-600">
              <div className="col-span-1">RESULT</div>
              <div className="col-span-4">MARKET</div>
              <div className="col-span-2 text-right">TOTAL BET</div>
              <div className="col-span-2 text-right">DATE</div>
              {userAddress && <div className="col-span-3 text-right">P&L</div>}
              {!userAddress && (
                <div className="col-span-3 text-right">AMOUNT</div>
              )}
            </div>

            {/* Trade rows */}
            <div className="divide-y-2 divide-black">
              {tradesLoading || pnlLoading ? (
                <div className="p-8 text-center text-gray-500 font-bold">
                  Loading trades...
                </div>
              ) : displayTrades.length === 0 ? (
                <div className="p-8 text-center text-gray-500 font-bold">
                  No trades found for this trader
                </div>
              ) : (
                displayTrades.map((trade, idx) => {
                  const tradeWithPnl = "pnl" in trade ? trade : null;
                  return (
                    <div
                      key={`${trade.transactionHash}-${idx}`}
                      className="grid grid-cols-12 gap-4 p-4 hover:bg-gray-50 transition-colors items-center"
                    >
                      <div className="col-span-1">
                        <div className="flex items-center gap-2">
                          {trade.side === "BUY" ? (
                            <CheckCircle2 className="h-5 w-5 text-green-600" />
                          ) : (
                            <XCircle className="h-5 w-5 text-red-600" />
                          )}
                          <span
                            className={`text-sm font-bold hidden lg:inline ${
                              trade.side === "BUY"
                                ? "text-green-600"
                                : "text-red-600"
                            }`}
                          >
                            {trade.side}
                          </span>
                        </div>
                      </div>
                      <div className="col-span-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-gray-200 border-2 border-black flex items-center justify-center text-xl overflow-hidden">
                            {trade.icon ? (
                              <img
                                src={trade.icon}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              "📊"
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{trade.title}</p>
                            <p className="text-xs text-gray-600">
                              {trade.size.toFixed(0)} {trade.outcome} @ $
                              {(trade.price * 100).toFixed(0)}¢
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="col-span-2 text-right">
                        <p className="font-bold">
                          ${(trade.size * trade.price).toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {trade.size.toFixed(0)} tokens
                        </p>
                      </div>
                      <div className="col-span-2 text-right">
                        <p className="font-bold text-sm">
                          {new Date(
                            trade.timestamp * 1000
                          ).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(
                            trade.timestamp * 1000
                          ).toLocaleTimeString()}
                        </p>
                      </div>
                      <div className="col-span-3 text-right">
                        {tradeWithPnl ? (
                          <>
                            <p
                              className={`font-bold ${
                                tradeWithPnl.pnl >= 0
                                  ? "text-green-600"
                                  : "text-red-600"
                              }`}
                            >
                              {tradeWithPnl.pnl >= 0 ? "+" : ""}$
                              {tradeWithPnl.pnl.toFixed(2)}
                            </p>
                            <p className="text-xs text-gray-500">
                              {tradeWithPnl.pnlType === "unrealized" &&
                                "(unrealized)"}
                              {tradeWithPnl.pnlType === "realized" &&
                                "(realized)"}
                              {tradeWithPnl.pnlType === "final" &&
                                tradeWithPnl.marketResolved &&
                                (tradeWithPnl.outcome ===
                                tradeWithPnl.winningOutcome
                                  ? "✓ Won"
                                  : "✗ Lost")}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-bold">
                              ${(trade.size * trade.price).toFixed(2)}
                            </p>
                            <p className="text-xs text-gray-500">Value</p>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Copy Trading Modal */}
      <CopyTradingModal
        traderAddress={traderAddress}
        traderName={
          profile?.name || profile?.pseudonym || traderInfo?.name || "Trader"
        }
        isOpen={showCopyModal}
        onClose={() => setShowCopyModal(false)}
      />
    </div>
  );
}
