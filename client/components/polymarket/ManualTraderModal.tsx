"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  X,
  Search,
  User,
  TrendingUp,
  DollarSign,
  AlertCircle,
} from "lucide-react";

interface ManualTraderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTraderValidated: (traderDetails: any) => void;
}

export function ManualTraderModal({
  isOpen,
  onClose,
  onTraderValidated,
}: ManualTraderModalProps) {
  const [traderAddress, setTraderAddress] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [traderDetails, setTraderDetails] = useState<any>(null);

  const handleValidateTrader = async () => {
    if (!traderAddress.trim()) {
      setError("Please enter a trader address");
      return;
    }

    if (!traderAddress.startsWith("0x") || traderAddress.length !== 42) {
      setError("Please enter a valid Ethereum address (0x...)");
      return;
    }

    setIsLoading(true);
    setError("");
    setTraderDetails(null);

    try {
      // Check if account is ready on Polymarket
      const checkResponse = await fetch(
        `/api/polymarket/check-account?address=${traderAddress}`
      );

      const accountStatus = await checkResponse.json();

      if (!accountStatus.isReady) {
        setError(
          `This address is not ready for copy trading. Please ensure:\n` +
            `1. The address has traded on Polymarket\n` +
            `2. The address is active\n` +
            `3. Try a different address`
        );
        return;
      }

      // Fetch trader profile details
      const profileResponse = await fetch(
        `/api/polymarket/trader/${traderAddress}`
      );
      const profileData = await profileResponse.json();

      if (profileData && profileData.address) {
        // Extract data from the actual API response structure
        const stats = profileData.stats || {};
        setTraderDetails({
          address: traderAddress,
          username:
            profileData.name ||
            profileData.pseudonym ||
            `Trader ${traderAddress.slice(0, 6)}...`,
          bio: profileData.bio || "",
          profileImage: profileData.profileImage || "",
          totalPnl: stats.profitLoss || 0,
          totalVolume: stats.totalVolume || 0,
          winRate: stats.winRate || 0,
          tradeCount: stats.totalTrades || 0,
          lastTradeTimestamp: stats.lastTradeTimestamp || null,
        });
      } else {
        // If profile fetch fails, still allow copy trading with basic info
        setTraderDetails({
          address: traderAddress,
          username: `Trader ${traderAddress.slice(0, 6)}...`,
          bio: "",
          profileImage: "",
          totalPnl: 0,
          totalVolume: 0,
          winRate: 0,
          tradeCount: 0,
          lastTradeTimestamp: null,
        });
      }
    } catch (error: any) {
      console.error("Failed to validate trader:", error);
      setError(`Failed to validate trader: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleProceedToCopy = () => {
    if (traderDetails) {
      onTraderValidated(traderDetails);
      onClose();
    }
  };

  const handleClose = () => {
    setTraderAddress("");
    setError("");
    setTraderDetails(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay bg-black/50 flex items-center justify-center p-4">
      <Card className="w-full max-w-lg max-h-[80vh] overflow-y-auto bg-white border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        {/* Header */}
        <div className="border-b-4 border-black p-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black">Copy Any Trader</h2>
            <p className="text-gray-600 text-sm mt-1">
              Enter a Polymarket trader address to start copy trading
            </p>
          </div>
          <Button
            onClick={handleClose}
            variant="ghost"
            size="icon"
            className="rounded-xl"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-4 space-y-4">
          {/* Address Input */}
          <div>
            <label className="block font-bold mb-2">Trader Proxy Address</label>
            <div className="flex gap-3">
              <Input
                type="text"
                placeholder="0x..."
                value={traderAddress}
                onChange={(e) => setTraderAddress(e.target.value)}
                className="border-2 border-black rounded-xl font-mono flex-1"
                disabled={isLoading}
              />
              <Button
                onClick={handleValidateTrader}
                disabled={isLoading || !traderAddress.trim()}
                className="bg-gray-800 hover:bg-gray-900 text-white font-bold rounded-xl border-2 border-gray-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-sm text-gray-600 mt-1">
              Enter the Ethereum address of the trader you want to copy
            </p>
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border-2 border-red-500 rounded-xl p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-700 whitespace-pre-line">
                  {error}
                </p>
              </div>
            </div>
          )}

          {/* Trader Details Display */}
          {traderDetails && (
            <div className="bg-gray-50 border-2 border-gray-300 rounded-xl p-3">
              <div className="flex items-center gap-3 mb-3">
                {traderDetails.profileImage ? (
                  <img
                    src={traderDetails.profileImage}
                    alt={traderDetails.username}
                    className="w-10 h-10 rounded-full border-2 border-gray-300 object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gray-300 border-2 border-gray-400 flex items-center justify-center">
                    <User className="h-5 w-5 text-gray-600" />
                  </div>
                )}
                <div>
                  <h3 className="font-bold text-gray-900 text-base">
                    {traderDetails.username}
                  </h3>
                  {traderDetails.bio && (
                    <p className="text-xs text-gray-600 italic">
                      "{traderDetails.bio}"
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-700 text-sm">
                    Address:
                  </span>
                  <span className="font-mono text-xs bg-gray-200 px-2 py-1 rounded">
                    {traderDetails.address.slice(0, 6)}...
                    {traderDetails.address.slice(-4)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white border border-gray-200 rounded-lg p-2">
                    <div className="flex items-center gap-1 mb-1">
                      <TrendingUp className="h-3 w-3 text-gray-600" />
                      <p className="text-xs font-medium text-gray-600">
                        Total P&L
                      </p>
                    </div>
                    <p
                      className={`font-bold text-sm ${
                        traderDetails.totalPnl >= 0
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      ${traderDetails.totalPnl.toLocaleString()}
                    </p>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-2">
                    <div className="flex items-center gap-1 mb-1">
                      <DollarSign className="h-3 w-3 text-gray-600" />
                      <p className="text-xs font-medium text-gray-600">
                        Volume
                      </p>
                    </div>
                    <p className="font-bold text-sm text-gray-800">
                      ${traderDetails.totalVolume.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white border border-gray-200 rounded-lg p-2">
                    <p className="text-xs font-medium text-gray-600 mb-1">
                      Total Trades
                    </p>
                    <p className="font-bold text-sm text-gray-800">
                      {traderDetails.tradeCount}
                    </p>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-2">
                    <p className="text-xs font-medium text-gray-600 mb-1">
                      Win Rate
                    </p>
                    <p className="font-bold text-sm text-gray-800">
                      {traderDetails.winRate > 0
                        ? `${(traderDetails.winRate * 100).toFixed(1)}%`
                        : "N/A"}
                    </p>
                  </div>
                </div>

                {traderDetails.lastTradeTimestamp && (
                  <div className="bg-white border border-gray-200 rounded-lg p-2">
                    <p className="text-xs font-medium text-gray-600 mb-1">
                      Last Trade
                    </p>
                    <p className="font-medium text-xs text-gray-800">
                      {new Date(
                        traderDetails.lastTradeTimestamp * 1000
                      ).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </div>

              <Button
                onClick={handleProceedToCopy}
                className="w-full mt-3 bg-gray-800 hover:bg-gray-900 text-white font-bold rounded-xl border-2 border-gray-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-sm py-2"
              >
                Proceed to Copy Trading Setup
              </Button>
            </div>
          )}

          {/* Instructions */}
          <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-3">
            <h3 className="font-bold mb-2 text-blue-900 text-sm">
              📋 How It Works
            </h3>
            <ul className="text-xs space-y-1 text-blue-800">
              <li>• Enter any Polymarket trader's proxy address</li>
              <li>• We'll validate the address and fetch trader details</li>
              <li>• Review the trader's performance before copying</li>
              <li>• Set up your copy trading parameters</li>
              <li>• Start automatically copying their trades</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
