"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  X,
  Copy,
  TrendingUp,
  Clock,
  DollarSign,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import { ethers } from "ethers";
import { useUser } from "@/lib/auth/hooks";

interface Trade {
  id: string;
  timestamp: number;
  side: "BUY" | "SELL";
  size: number;
  price: number;
  title: string;
  outcome: string;
  asset_id: string;
  transactionHash: string;
  pnl?: number;
  status?: "pending" | "copied" | "failed";
}

interface CopyTradingModalProps {
  traderAddress: string;
  traderName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function CopyTradingModal({
  traderAddress,
  traderName,
  isOpen,
  onClose,
}: CopyTradingModalProps) {
  const { user } = useUser();
  const [step, setStep] = useState<"setup" | "active">("setup");
  // Trader proxy address to follow; if opened from leaderboard, it's provided
  const [proxyAddress, setProxyAddress] = useState(traderAddress || "");
  const [budget, setBudget] = useState("");
  // Follower address is user's Safe if available, else Polymarket EOA
  const followerAddress =
    (user as any)?.polyMarket?.safeAddress ||
    (user as any)?.polyMarket?.address ||
    "";
  const [isActive, setIsActive] = useState(false);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [copiedTrades, setCopiedTrades] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<any[]>([]);
  const [currentSession, setCurrentSession] = useState<any>(null);
  const [copiedTradesDetailed, setCopiedTradesDetailed] = useState<any[]>([]);
  const [tradesLoading, setTradesLoading] = useState(false);
  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [exportConfirmText, setExportConfirmText] = useState("");
  const [exportingKey, setExportingKey] = useState(false);
  const [exportedPrivateKey, setExportedPrivateKey] = useState<string | null>(
    null
  );
  const [revealPrivateKey, setRevealPrivateKey] = useState(false);
  const [accountCheckFailed, setAccountCheckFailed] = useState(false);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add("modal-open");
    } else {
      document.body.classList.remove("modal-open");
    }

    return () => {
      document.body.classList.remove("modal-open");
    };
  }, [isOpen]);

  // Load existing sessions for this user and check for active session with this trader
  useEffect(() => {
    const loadSessions = async () => {
      if (!user?.email) return;
      try {
        const res = await fetch(
          `/api/copy-trade/list?user_email=${encodeURIComponent(user.email)}`
        );
        const data = await res.json();
        if (data.success) {
          const userSessions = data.sessions || [];
          setSessions(userSessions);

          // Check if there's an active session for this trader
          const activeSession = userSessions.find(
            (s: any) =>
              s.status === "active" &&
              s.trader_proxy_address?.toLowerCase() ===
                traderAddress.toLowerCase()
          );

          if (activeSession) {
            setCurrentSession(activeSession);
            setStep("active");
            setIsActive(true);
            setProxyAddress(traderAddress);
            setBudget(activeSession.max_investment.toString());
            setStatus(`✅ Monitoring ${traderName} for new trades...`);
          } else {
            setCurrentSession(null);
            setStep("setup");
            setIsActive(false);
          }
        }
      } catch (e) {
        console.error("Failed to load sessions", e);
      }
    };
    loadSessions();
  }, [user?.email, traderAddress, traderName, isOpen]);

  const [lastRefreshTime, setLastRefreshTime] = useState(0);

  // Fetch detailed copied trades for this session
  const fetchCopiedTradesDetailed = async () => {
    if (!user?.email || !currentSession) return;

    // Debounce: prevent calls within 2 seconds of each other
    const now = Date.now();
    if (now - lastRefreshTime < 2000) {
      console.log("Skipping refresh - too soon");
      return;
    }
    setLastRefreshTime(now);

    try {
      setTradesLoading(true);
      const res = await fetch(
        `/api/copy-trade/logs?user_email=${encodeURIComponent(
          user.email
        )}&trader_proxy_address=${traderAddress}&limit=20`
      );
      const data = await res.json();
      if (data.success) {
        setCopiedTradesDetailed(data.trades || []);
      }
    } catch (e) {
      console.error("Failed to fetch detailed trades", e);
    } finally {
      setTradesLoading(false);
    }
  };

  // Poll for session updates every 10 seconds to show real-time progress (reduced frequency)
  useEffect(() => {
    if (!isOpen || !user?.email) return;

    let intervalId: NodeJS.Timeout;

    const pollSessions = async () => {
      try {
        const res = await fetch(
          `/api/copy-trade/list?user_email=${encodeURIComponent(user.email)}`
        );
        const data = await res.json();
        if (data.success) {
          const userSessions = data.sessions || [];
          setSessions(userSessions);

          // Update current session with latest data
          const activeSession = userSessions.find(
            (s: any) =>
              s.status === "active" &&
              s.trader_proxy_address?.toLowerCase() ===
                traderAddress.toLowerCase()
          );

          if (activeSession && currentSession) {
            setCurrentSession(activeSession);
            // Update status with real-time info
            const copiedCount = activeSession.copied_trades?.length || 0;
            setStatus(
              `✅ Monitoring ${traderName} - ${copiedCount} trades copied`
            );
          }
        }
      } catch (e) {
        console.error("Failed to poll sessions", e);
      }
    };

    // Poll immediately only once
    pollSessions();

    // Then every 10 seconds (reduced from 3 seconds)
    intervalId = setInterval(pollSessions, 10000);

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [isOpen, user?.email, traderAddress, traderName]); // Removed currentSession from dependencies

  // Fetch detailed trades when session becomes active (with debouncing)
  useEffect(() => {
    if (currentSession && isActive) {
      // Add a small delay to prevent immediate calls
      const timeoutId = setTimeout(() => {
        fetchCopiedTradesDetailed();
      }, 1000);

      return () => clearTimeout(timeoutId);
    }
  }, [currentSession?.status, isActive]); // Only depend on status changes, not the entire session object

  const handleStart = async () => {
    if (!proxyAddress) {
      setError("Please enter the trader's proxy address to follow");
      return;
    }

    if (!budget || parseFloat(budget) <= 0) {
      setError("Please enter a valid budget amount");
      return;
    }

    if (!followerAddress) {
      setError(
        "You need a Polymarket account (Safe address) to start copy trading. Please create your Polymarket account from Settings first."
      );
      setStatus("");
      return;
    }

    setError("");
    setStatus("🔍 Checking your Polymarket account...");
    setAccountCheckFailed(false); // Reset on new attempt

    try {
      // First: Check if user's own Safe account is ready
      const userAccountCheck = await fetch(
        `/api/polymarket/check-account?address=${followerAddress}`
      );
      const userAccountStatus = await userAccountCheck.json();

      if (!userAccountStatus.isReady) {
        setAccountCheckFailed(true);
        setError(
          `Your Polymarket account is not ready yet. Please:\n\n` +
            `1. Export your private key (button below)\n` +
            `2. Import it into MetaMask\n` +
            `3. Go to polymarket.com and connect MetaMask\n` +
            `4. Deposit funds to your Safe: ${followerAddress.slice(
              0,
              8
            )}...${followerAddress.slice(-6)}\n` +
            `5. Place at least one trade (even $1)\n` +
            `6. Then try again\n\n` +
            `Your Safe Address: ${followerAddress}`
        );
        setStatus("");
        return;
      }

      // Reset account check failed flag if account is ready
      setAccountCheckFailed(false);

      setStatus("🔍 Checking trader account...");

      // Enforce one active session per user/trader (client-side guard)
      try {
        const check = await fetch(
          `/api/copy-trade/list?user_proxy_address=${encodeURIComponent(
            followerAddress
          )}`
        );
        const list = await check.json();
        const hasActive = (list.sessions || []).some(
          (s: any) =>
            s.trader_proxy_address?.toLowerCase() ===
              traderAddress.toLowerCase() && s.status === "active"
        );
        if (hasActive) {
          setError(
            "You already have an active session with this trader. Please stop it first."
          );
          setStatus("");
          return;
        }
      } catch {}

      // Check if trader account is ready (their proxy address)
      const checkResponse = await fetch(
        `/api/polymarket/check-account?address=${proxyAddress}`
      );
      const accountStatus = await checkResponse.json();

      if (!accountStatus.isReady) {
        setError(
          `Trader account not ready. Please:\n` +
            `1. Go to polymarket.com\n` +
            `2. Connect wallet: ${proxyAddress}\n` +
            `3. Place at least one trade\n` +
            `4. Then try again`
        );
        setStatus("");
        return;
      }

      // Create session in backend (hashing done server-side)
      setStatus("🧾 Creating copy session...");
      const startRes = await fetch("/api/copy-trade/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Backend will decrypt private key from DB; no private key sent
          user_email: user?.email,
          privy_id: (user as any)?.privyId,
          user_proxy_address: followerAddress,
          trader_proxy_address: traderAddress,
          max_investment: parseFloat(budget),
        }),
      });
      if (startRes.status === 409) {
        setError("Active session already exists for this trader.");
        setStatus("");
        return;
      }
      if (!startRes.ok) {
        const msg = await startRes.text();
        throw new Error(msg || "Failed to create session");
      }

      // Fetch initial trades
      const response = await fetch(
        `/api/polymarket/trades/${traderAddress}?limit=10`
      );
      const initialTrades = await response.json();
      setTrades(initialTrades);

      // Mark all existing trades as already copied (don't copy historical trades)
      const existingTradeIds = new Set(
        initialTrades.map((t: any) => t.transactionHash || t.timestamp)
      );
      setCopiedTrades(existingTradeIds as Set<string>);

      setIsActive(true);
      setStep("active");
      setStatus(`✅ Monitoring ${traderName} for new trades...`);
    } catch (error: any) {
      setError(`Error: ${error.message}`);
      setStatus("");
    }
  };

  const copyTrade = async (trade: Trade) => {
    try {
      // BUY-only enforcement
      if (trade.side !== "BUY") {
        return;
      }
      setStatus(
        `📋 Copying: ${trade.side} ${trade.size} @ $${(
          trade.price * 100
        ).toFixed(0)}¢`
      );

      const tokenId = trade.asset_id || (trade as any).asset;

      if (!tokenId) {
        console.error("No token ID found in trade:", trade);
        return;
      }

      const response = await fetch("/api/polymarket/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userAddress: followerAddress,
          tokenId: tokenId,
          side: trade.side,
          size: trade.size,
          price: trade.price,
          orderType: "limit",
        }),
      });

      const result = await response.json();

      if (result.success) {
        setStatus(`✅ Copied: ${trade.title}`);

        // Update trade status
        setTrades((prev) =>
          prev.map((t) =>
            (t.transactionHash || t.timestamp) ===
            (trade.transactionHash || trade.timestamp)
              ? { ...t, status: "copied" as const }
              : t
          )
        );
      } else {
        console.error("Copy failed:", result.error);
        setStatus(`❌ Failed: ${result.error}`);
      }
    } catch (error: any) {
      console.error("Error copying trade:", error);
      setStatus(`❌ Error: ${error.message}`);
    }
  };

  const handleStop = () => {
    const doStop = async () => {
      try {
        await fetch("/api/copy-trade/stop", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_proxy_address: followerAddress || proxyAddress,
            trader_proxy_address: traderAddress,
          }),
        });
      } catch (e) {
        console.error("Failed to stop session", e);
      } finally {
        setIsActive(false);
        setStep("setup");
        setStatus("⏸️ Stopped monitoring");
        setCurrentSession(null);
        // Refresh sessions to update the UI
        if (user?.email) {
          try {
            const res = await fetch(
              `/api/copy-trade/list?user_email=${encodeURIComponent(
                user.email
              )}`
            );
            const data = await res.json();
            if (data.success) {
              setSessions(data.sessions || []);
            }
          } catch (e) {
            console.error("Failed to refresh sessions", e);
          }
        }
      }
    };
    doStop();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay bg-black/50 flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b-4 border-black p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black">
              {currentSession
                ? `View Trading: ${traderName}`
                : `Copy Trade: ${traderName}`}
            </h2>
            <p className="text-gray-600 text-sm mt-1">
              {traderAddress.slice(0, 6)}...{traderAddress.slice(-4)}
              {currentSession && (
                <span className="ml-2 px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-bold">
                  Active Session
                </span>
              )}
            </p>
          </div>
          <Button
            onClick={onClose}
            variant="ghost"
            size="icon"
            className="rounded-xl"
          >
            <X className="h-6 w-6" />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          {/* Setup Step */}
          {step === "setup" && (
            <div className="space-y-4">
              {/* Existing sessions list */}
              {sessions.length > 0 && (
                <div className="bg-gray-50 border-2 border-black rounded-xl p-4">
                  <h3 className="font-bold mb-2">Current Sessions</h3>
                  <ul className="text-sm space-y-1">
                    {sessions.map((s, i) => (
                      <li key={i} className="flex items-center justify-between">
                        <span>
                          {s.trader_proxy_address?.slice(0, 6)}...
                          {s.trader_proxy_address?.slice(-4)}
                          {" • "}
                          {s.status}
                        </span>
                        {s.status === "active" && (
                          <span className="text-xs px-2 py-1 rounded bg-green-100 text-green-700 font-bold">
                            Active
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!traderAddress && (
                <div>
                  <label className="block font-bold mb-2">
                    Trader Proxy Address to Follow
                  </label>
                  <Input
                    type="text"
                    placeholder="0x..."
                    value={proxyAddress}
                    onChange={(e) => setProxyAddress(e.target.value)}
                    className="border-2 border-black rounded-xl font-mono"
                  />
                  <p className="text-sm text-gray-600 mt-1">
                    The trader's Polymarket proxy address you want to copy
                  </p>
                </div>
              )}

              {followerAddress ? (
                <div className="bg-gray-50 border-2 border-black rounded-xl p-3 space-y-2">
                  <div>
                    <p className="text-xs text-gray-600 font-bold">
                      Polymarket Address
                    </p>
                    <p className="text-sm font-mono font-bold break-all">
                      {followerAddress}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(followerAddress);
                          alert("Address copied to clipboard");
                        } catch {
                          alert("Copy failed");
                        }
                      }}
                      variant="outline"
                      size="sm"
                      className="rounded-lg border-2 border-black font-bold text-xs"
                    >
                      Copy Address
                    </Button>
                  </div>

                  {/* Only show export functionality when account check failed */}
                  {accountCheckFailed && (
                    <>
                      <div className="flex gap-2 mt-2">
                        <Button
                          onClick={() => {
                            setShowExportConfirm(true);
                            setExportedPrivateKey(null);
                            setRevealPrivateKey(false);
                            setExportConfirmText("");
                          }}
                          variant="outline"
                          size="sm"
                          className="rounded-lg border-2 border-yellow-600 font-bold text-xs bg-yellow-50 text-yellow-800 hover:bg-yellow-100"
                        >
                          Export Private Key
                        </Button>
                      </div>

                      {showExportConfirm && (
                        <div className="space-y-2 p-2 border-2 border-yellow-500 rounded-lg bg-yellow-50">
                          <p className="text-xs text-gray-700 font-bold">
                            Type <span className="font-black">EXPORT</span> to
                            confirm you understand the risks.
                          </p>
                          <input
                            value={exportConfirmText}
                            onChange={(e) =>
                              setExportConfirmText(e.target.value)
                            }
                            placeholder="Type EXPORT"
                            className="w-full rounded-md border-2 border-black px-2 py-1 text-xs"
                          />
                          <div className="flex gap-2">
                            <Button
                              onClick={async () => {
                                if (!user || !(user as any)?.privyId) {
                                  alert("Not authenticated");
                                  return;
                                }
                                if (exportConfirmText !== "EXPORT") return;
                                setExportingKey(true);
                                setExportedPrivateKey(null);
                                try {
                                  const res = await fetch(
                                    "/api/wallet/export",
                                    {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        privyId: (user as any).privyId,
                                      }),
                                    }
                                  );
                                  if (!res.ok) {
                                    const txt = await res.text();
                                    throw new Error(txt);
                                  }
                                  const data = await res.json();
                                  if (data?.privateKey) {
                                    setExportedPrivateKey(data.privateKey);
                                    setRevealPrivateKey(false);
                                  }
                                } catch (e: any) {
                                  console.error(e);
                                  alert("Failed to export private key");
                                } finally {
                                  setExportingKey(false);
                                }
                              }}
                              disabled={
                                exportConfirmText !== "EXPORT" || exportingKey
                              }
                              variant="outline"
                              size="sm"
                              className="rounded-lg border-2 border-black font-bold text-xs"
                            >
                              {exportingKey ? "Exporting..." : "Confirm"}
                            </Button>
                            <Button
                              onClick={() => {
                                setShowExportConfirm(false);
                                setExportConfirmText("");
                                setExportedPrivateKey(null);
                                setRevealPrivateKey(false);
                              }}
                              variant="outline"
                              size="sm"
                              className="rounded-lg border-2 border-black font-bold text-xs bg-transparent"
                            >
                              Cancel
                            </Button>
                          </div>

                          {exportedPrivateKey && (
                            <div className="space-y-2 mt-2">
                              <div className="text-xs font-bold">
                                Your Private Key
                              </div>
                              <div className="flex gap-2">
                                <input
                                  type={revealPrivateKey ? "text" : "password"}
                                  value={exportedPrivateKey}
                                  readOnly
                                  className="flex-1 rounded-md border-2 border-black px-2 py-1 text-xs font-mono"
                                />
                                <Button
                                  onClick={() => setRevealPrivateKey((v) => !v)}
                                  variant="outline"
                                  size="sm"
                                  className="border-2 border-black font-bold text-xs"
                                >
                                  {revealPrivateKey ? "Hide" : "Show"}
                                </Button>
                                <Button
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(
                                        exportedPrivateKey
                                      );
                                      alert("Copied to clipboard");
                                    } catch {
                                      alert("Copy failed");
                                    }
                                  }}
                                  variant="outline"
                                  size="sm"
                                  className="border-2 border-black font-bold text-xs"
                                >
                                  Copy
                                </Button>
                              </div>
                              <p className="text-xs text-red-700 font-bold">
                                ⚠️ Keep this private key secure! Import it to
                                MetaMask to use on Polymarket.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {!accountCheckFailed && (
                    <p className="text-xs text-gray-500 mt-1">
                      This is your Polymarket Safe account. Ready for copy
                      trading.
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-3">
                  <p className="text-xs font-bold text-yellow-800">
                    No Polymarket account found. Create your Safe account from
                    Settings first.
                  </p>
                </div>
              )}

              <div>
                <label className="block font-bold mb-2">
                  Copy Trading Budget
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg font-black">
                    $
                  </span>
                  <Input
                    type="number"
                    placeholder="155"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="border-2 border-black rounded-xl pl-8 text-lg font-bold"
                    min="0"
                    step="0.01"
                  />
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Maximum amount you want to allocate for copy trading this
                  trader.
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border-2 border-red-500 rounded-xl p-4">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700 whitespace-pre-line">
                      {error}
                    </p>
                  </div>
                </div>
              )}

              {status && (
                <div className="bg-blue-50 border-2 border-blue-500 rounded-xl p-4">
                  <p className="text-sm font-medium">{status}</p>
                </div>
              )}

              <Button
                onClick={handleStart}
                className="w-full bg-black text-white hover:bg-gray-800 rounded-xl h-12 text-lg font-bold"
              >
                <Copy className="mr-2 h-5 w-5" />
                Start Copy Trading
              </Button>

              <div className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-4">
                <h3 className="font-bold mb-2">📋 How It Works</h3>
                <ul className="text-sm space-y-1 text-gray-700">
                  <li>• Export your private key from Settings</li>
                  <li>• Import it to MetaMask and connect on Polymarket</li>
                  <li>• Deposit funds to your Safe address</li>
                  <li>• Place at least one trade to activate your account</li>
                  <li>• Set your budget for copy trading this trader</li>
                  <li>• Monitors trader every 1 second for new trades</li>
                  <li>• Automatically copies each new trade instantly</li>
                  <li>• Tracks trade size, date, P&L, and contract details</li>
                  <li>• You can stop anytime</li>
                </ul>
              </div>
            </div>
          )}

          {/* Active Step */}
          {step === "active" && (
            <div className="space-y-4">
              {/* Status */}
              <div className="bg-green-50 border-2 border-green-500 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-green-900">🟢 Active</p>
                    <p className="text-sm text-green-700 mt-1">{status}</p>
                    {currentSession && (
                      <div className="mt-2 text-xs text-gray-600">
                        <p>
                          Session started:{" "}
                          {new Date(currentSession.created_at).toLocaleString()}
                        </p>
                        <p>
                          Proxy:{" "}
                          {currentSession.user_proxy_address?.slice(0, 6)}...
                          {currentSession.user_proxy_address?.slice(-4)}
                        </p>
                      </div>
                    )}
                  </div>
                  <Button
                    onClick={handleStop}
                    variant="destructive"
                    className="rounded-xl"
                  >
                    Stop
                  </Button>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-4 gap-4">
                <Card className="p-4 border-2 border-black rounded-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <DollarSign className="h-4 w-4 text-green-600" />
                    <p className="text-sm font-medium text-gray-600">Budget</p>
                  </div>
                  <p className="text-2xl font-black">${budget}</p>
                </Card>

                <Card className="p-4 border-2 border-black rounded-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="h-4 w-4 text-blue-600" />
                    <p className="text-sm font-medium text-gray-600">
                      Monitored
                    </p>
                  </div>
                  <p className="text-2xl font-black">{trades.length}</p>
                </Card>

                <Card className="p-4 border-2 border-black rounded-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <Copy className="h-4 w-4 text-green-600" />
                    <p className="text-sm font-medium text-gray-600">Copied</p>
                  </div>
                  <p className="text-2xl font-black">
                    {copiedTradesDetailed.length}
                  </p>
                </Card>

                <Card className="p-4 border-2 border-black rounded-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="h-4 w-4 text-purple-600" />
                    <p className="text-sm font-medium text-gray-600">Polling</p>
                  </div>
                  <p className="text-2xl font-black">1s</p>
                </Card>
              </div>

              {/* Recent Copied Trades */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold">Recent Copied Trades</h3>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={fetchCopiedTradesDetailed}
                      disabled={tradesLoading}
                      className="rounded-lg border-2 border-black font-bold text-xs px-3 py-1"
                    >
                      <RefreshCw
                        className={`h-3 w-3 mr-1 ${
                          tradesLoading ? "animate-spin" : ""
                        }`}
                      />
                      Refresh
                    </Button>
                    {tradesLoading && (
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <div className="w-4 h-4 border-2 border-gray-300 border-t-black rounded-full animate-spin"></div>
                        Loading...
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {copiedTradesDetailed.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="text-4xl mb-3">📊</div>
                      <p className="text-gray-500 font-bold mb-2">
                        No trades copied yet
                      </p>
                      <p className="text-sm text-gray-400">
                        Worker is monitoring for new trades from {traderName}...
                      </p>
                    </div>
                  ) : (
                    copiedTradesDetailed.map((trade: any, index: number) => (
                      <Card
                        key={index}
                        className="p-4 border-2 border-black rounded-xl hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span
                                className={`px-2 py-1 rounded-lg text-xs font-bold ${
                                  trade.direction === "BUY"
                                    ? "bg-green-100 text-green-700"
                                    : "bg-red-100 text-red-700"
                                }`}
                              >
                                {trade.direction || "BUY"}
                              </span>
                              <span className="text-xs text-gray-500 font-bold">
                                Trade #{index + 1}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-2">
                              <div>
                                <p className="text-xs font-bold text-gray-600 mb-1">
                                  Amount
                                </p>
                                <p className="text-sm font-bold">
                                  {trade.amount?.toLocaleString() || "N/A"}{" "}
                                  shares
                                </p>
                              </div>
                              <div>
                                <p className="text-xs font-bold text-gray-600 mb-1">
                                  Asset ID
                                </p>
                                <p className="text-sm font-bold font-mono">
                                  {trade.asset?.slice(0, 8)}...
                                  {trade.asset?.slice(-4)}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 text-xs text-gray-500">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {new Date(trade.timestamp).toLocaleString()}
                              </span>
                              <span className="flex items-center gap-1">
                                <DollarSign className="h-3 w-3" />
                                Trade ID: {trade.trade_id?.slice(0, 8)}...
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-bold">
                              ✅ Copied
                            </span>
                            <span className="text-xs text-gray-500">
                              {new Date(trade.created_at).toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
