"use client";

import { usePrivy } from "@privy-io/react-auth";
import { Button } from "@/components/ui/button";
import { X, LogOut, Trash2, DollarSign, User } from "lucide-react";
import { useUser } from "@/lib/auth/hooks";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useEffect, useState } from "react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { user: privyUser, logout } = usePrivy();
  const { user, isLoading } = useUser();
  const { refreshUser } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [exportedKey, setExportedKey] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [safeAddress, setSafeAddress] = useState<string | null>(null);
  const [checkingSafe, setCheckingSafe] = useState(false);
  const [creatingSafe, setCreatingSafe] = useState(false);
  const [toast, setToast] = useState<null | {
    type: "success" | "error" | "info";
    message: string;
  }>(null);
  const [needsFunds, setNeedsFunds] = useState(false);
  const [maticBalance, setMaticBalance] = useState<null | number>(null);
  const [sendAmount, setSendAmount] = useState<string>("0.5");
  const [maticUsd, setMaticUsd] = useState<null | number>(null);
  const [senderAddress, setSenderAddress] = useState<string | null>(null);
  const [senderBalance, setSenderBalance] = useState<null | number>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [depositLoading, setDepositLoading] = useState(false);
  const [safeMaticBalance, setSafeMaticBalance] = useState<null | number>(null);
  const [safeUsdcBalance, setSafeUsdcBalance] = useState<null | number>(null);

  const showToast = (
    message: string,
    type: "success" | "error" | "info" = "info"
  ) => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  };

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

  // Check safe status when opened
  useEffect(() => {
    const run = async () => {
      if (!isOpen || !privyUser?.id) return;
      setCheckingSafe(true);
      try {
        const res = await fetch(
          `/api/polymarket/safe/status?privyId=${encodeURIComponent(
            privyUser.id
          )}`
        );
        if (res.ok) {
          const data = await res.json();
          setSafeAddress(data.safeAddress || null);
        }
      } finally {
        setCheckingSafe(false);
      }
    };
    run();
  }, [isOpen, privyUser?.id]);

  // Fetch MATIC balance for user's Polymarket EOA
  useEffect(() => {
    const loadBalance = async () => {
      try {
        setBalanceLoading(true);
        const addr = user?.polyMarket?.address;
        if (!isOpen || !addr) {
          setMaticBalance(null);
          return;
        }
        const res = await fetch(
          `/api/polymarket/balance?address=${encodeURIComponent(addr)}`
        );
        if (res.ok) {
          const data = await res.json();
          setMaticBalance(
            typeof data.balanceMatic === "number" ? data.balanceMatic : null
          );
        }
        // Safe balances if exists
        if (safeAddress) {
          const res2 = await fetch(
            `/api/polymarket/balance?address=${encodeURIComponent(safeAddress)}`
          );
          if (res2.ok) {
            const data2 = await res2.json();
            setSafeMaticBalance(
              typeof data2.balanceMatic === "number" ? data2.balanceMatic : null
            );
          } else {
            setSafeMaticBalance(null);
          }

          // USDC (token) balance for Safe (Polymarket trades in USDC)
          const res3 = await fetch(
            `/api/polymarket/usdc-balance?address=${encodeURIComponent(
              safeAddress
            )}`
          );
          if (res3.ok) {
            const data3 = await res3.json();
            setSafeUsdcBalance(
              typeof data3.balance === "number" ? data3.balance : null
            );
          } else {
            setSafeUsdcBalance(null);
          }
        } else {
          setSafeMaticBalance(null);
          setSafeUsdcBalance(null);
        }
      } catch {
      } finally {
        setBalanceLoading(false);
      }
    };
    loadBalance();
  }, [isOpen, user?.polyMarket?.address, needsFunds, safeAddress]);

  // Fetch MATIC USD price
  useEffect(() => {
    const loadPrice = async () => {
      try {
        if (!isOpen) return;
        const res = await fetch("/api/polymarket/price", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setMaticUsd(typeof data.usd === "number" ? data.usd : null);
        }
      } catch {}
    };
    loadPrice();
  }, [isOpen]);

  // When funds are needed and price available, default to ~$0.5 in MATIC
  useEffect(() => {
    if (needsFunds && maticUsd && isFinite(maticUsd) && maticUsd > 0) {
      const maticForHalfDollar = 0.5 / maticUsd;
      setSendAmount(maticForHalfDollar.toFixed(4));
    }
  }, [needsFunds, maticUsd]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white border-4 border-black rounded-2xl shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] p-6 w-full max-w-md mx-4 relative animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-visible">
        {toast && (
          <div
            className={`absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl border-2 font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
              toast.type === "success"
                ? "bg-green-100 border-green-600 text-green-800"
                : toast.type === "error"
                ? "bg-red-100 border-red-600 text-red-800"
                : "bg-blue-100 border-blue-600 text-blue-800"
            }`}
          >
            {toast.message}
          </div>
        )}
        <button
          onClick={onClose}
          className="absolute -top-3 -right-3 w-8 h-8 bg-red-500 border-2 border-black rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] pointer-events-auto"
        >
          <X className="h-4 w-4 text-white" />
        </button>

        <div className="max-h-[80vh] overflow-y-auto pr-1">
          <div className="mb-6">
            <h2 className="text-2xl font-black mb-2">Settings</h2>
            {isLoading ? (
              <p className="text-sm text-gray-600 font-bold">Loading...</p>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-2 border-black flex items-center justify-center">
                  {user?.profilePicture ? (
                    <img
                      src={user.profilePicture}
                      alt={user.displayName || "User"}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-4 w-4 text-white" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {user?.displayName || user?.email?.split("@")[0] || "User"}
                  </p>
                  <p className="text-xs text-gray-600">
                    {user?.email || "No email"}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Wallet linking section removed per requirements */}

          {/* Polymarket Safe Account */}
          <div className="mb-6 p-3 border-2 border-black rounded-xl bg-white">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold">Polymarket Account</div>
                <div className="text-xs text-gray-600">
                  {checkingSafe
                    ? "Checking..."
                    : safeAddress
                    ? `Safe: ${safeAddress}`
                    : "Not created"}
                </div>
                <div className="text-xs text-gray-600 font-bold mt-1 flex items-center gap-2">
                  Balance:{" "}
                  {balanceLoading
                    ? "Loading..."
                    : maticBalance === null
                    ? "—"
                    : `${maticBalance.toFixed(6)} MATIC`}
                  <Button
                    variant="outline"
                    className="rounded-lg border-2 border-black px-2 py-1 text-xs"
                    onClick={() => {
                      // trigger balance reload by toggling needsFunds state
                      setNeedsFunds((v) => !v);
                    }}
                  >
                    Refresh
                  </Button>
                </div>

                {safeAddress && (
                  <div className="text-xs text-gray-600 font-bold mt-1">
                    Safe USDC:{" "}
                    {balanceLoading
                      ? "Loading..."
                      : safeUsdcBalance === null
                      ? "—"
                      : `${safeUsdcBalance.toFixed(2)} USDC`}
                  </div>
                )}
              </div>
              {!safeAddress && (
                <Button
                  onClick={async () => {
                    if (!privyUser?.id || creatingSafe) return;
                    setCreatingSafe(true);
                    try {
                      const res = await fetch("/api/polymarket/safe/create", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ privyId: privyUser.id }),
                      });
                      const data = await res.json();
                      if (!res.ok || !data.success) {
                        if (
                          res.status === 402 ||
                          data?.error === "INSUFFICIENT_FUNDS"
                        ) {
                          const addr =
                            user?.polyMarket?.address ||
                            "your Polymarket address";
                          showToast(
                            `Insufficient MATIC for gas. Deposit about $0.5 worth of MATIC to ${addr} and try again.`,
                            "error"
                          );
                          setNeedsFunds(true);
                          return;
                        }
                        throw new Error(data?.error || "Failed");
                      }
                      setSafeAddress(data.safeAddress);
                      showToast(
                        "Polymarket Safe created successfully",
                        "success"
                      );
                      setNeedsFunds(false);
                      // refresh user state to include safeAddress
                      try {
                        await refreshUser();
                      } catch {}
                    } catch (e: any) {
                      console.error(e);
                      showToast("Failed to create Polymarket account", "error");
                    } finally {
                      setCreatingSafe(false);
                    }
                  }}
                  variant="outline"
                  className="rounded-xl border-2 border-black font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                >
                  {creatingSafe ? "Creating..." : "Create Polymarket Account"}
                </Button>
              )}
            </div>
          </div>

          {/* Deposit helper when funds are needed */}
          {needsFunds && (
            <div className="mb-6 p-3 border-2 border-black rounded-xl bg-white">
              <div className="font-bold mb-2">Fund Polymarket Address</div>
              <div className="text-xs font-bold text-gray-600 mb-2">
                Address: {user?.polyMarket?.address || "—"}
              </div>
              <div className="flex items-center gap-2 mb-3">
                <Button
                  variant="outline"
                  className="rounded-xl border-2 border-black font-bold"
                  onClick={async () => {
                    try {
                      if (!user?.polyMarket?.address) return;
                      await navigator.clipboard.writeText(
                        user.polyMarket.address
                      );
                      showToast("Address copied to clipboard", "success");
                    } catch {}
                  }}
                >
                  Copy Address
                </Button>
                <div className="text-xs font-bold text-gray-600">
                  Balance:{" "}
                  {maticBalance === null
                    ? "—"
                    : `${maticBalance.toFixed(6)} MATIC`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={sendAmount}
                  onChange={(e) => setSendAmount(e.target.value)}
                  type="number"
                  min={0}
                  step={0.01}
                  className="w-28 rounded-md border-2 border-black px-3 py-2 text-sm"
                />
                <span className="text-sm font-bold">MATIC</span>
                {maticUsd && isFinite(maticUsd) && (
                  <span className="text-xs text-gray-600 font-bold">
                    (~${(Number(sendAmount || 0) * maticUsd).toFixed(2)} USD)
                  </span>
                )}
                <Button
                  variant="outline"
                  className="rounded-xl border-2 border-black font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                  onClick={async () => {
                    try {
                      setDepositLoading(true);
                      if (!user?.polyMarket?.address) return;
                      if (!(window as any).ethereum) {
                        showToast("No wallet provider found", "error");
                        return;
                      }
                      const { ethers } = await import("ethers");
                      const provider = new ethers.providers.Web3Provider(
                        (window as any).ethereum
                      );
                      // Request account access
                      try {
                        await provider.send("eth_requestAccounts", []);
                      } catch {
                        showToast("Wallet connection rejected", "error");
                        return;
                      }
                      // Ensure Polygon mainnet
                      await provider
                        .send("wallet_switchEthereumChain", [
                          { chainId: "0x89" },
                        ])
                        .catch(async (err: any) => {
                          if (err?.code === 4902) {
                            await provider.send("wallet_addEthereumChain", [
                              {
                                chainId: "0x89",
                                chainName: "Polygon Mainnet",
                                nativeCurrency: {
                                  name: "MATIC",
                                  symbol: "MATIC",
                                  decimals: 18,
                                },
                                rpcUrls: ["https://polygon-rpc.com"],
                                blockExplorerUrls: ["https://polygonscan.com"],
                              },
                            ]);
                          } else {
                            throw err;
                          }
                        });
                      const signer = provider.getSigner();
                      const from = await signer.getAddress();
                      setSenderAddress(from);
                      try {
                        const balWei = await provider.getBalance(from);
                        setSenderBalance(
                          Number(ethers.utils.formatEther(balWei))
                        );
                      } catch {}
                      const value = ethers.utils.parseEther(
                        String(sendAmount || "0.5")
                      );
                      const tx = await signer.sendTransaction({
                        to: user.polyMarket.address,
                        value,
                      });
                      showToast("Funding transaction sent", "success");
                      await tx.wait();
                      showToast("Funding confirmed on-chain", "success");
                      setNeedsFunds(false);
                      // Refresh displayed balances
                      try {
                        const balWei = await provider.getBalance(
                          user.polyMarket.address
                        );
                        setMaticBalance(
                          Number(ethers.utils.formatEther(balWei))
                        );
                      } catch {}
                      // Optionally auto-create safe if not present
                      if (!safeAddress) {
                        try {
                          const res2 = await fetch(
                            "/api/polymarket/safe/create",
                            {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ privyId: privyUser?.id }),
                            }
                          );
                          const data2 = await res2.json();
                          if (res2.ok && data2.success) {
                            setSafeAddress(data2.safeAddress);
                            showToast(
                              "Polymarket Safe created successfully",
                              "success"
                            );
                            try {
                              await refreshUser();
                            } catch {}
                          }
                        } catch {}
                      }
                    } catch (e: any) {
                      console.error(e);
                      const msg = String(e?.message || "").toLowerCase();
                      const nested = String(
                        e?.data?.message || ""
                      ).toLowerCase();
                      const insufficient =
                        msg.includes("insufficient funds") ||
                        nested.includes("insufficient funds");
                      if (insufficient) {
                        showToast(
                          `Your wallet has insufficient MATIC to send this amount${
                            senderBalance != null
                              ? ` (balance: ${senderBalance.toFixed(4)} MATIC)`
                              : ""
                          }. Reduce the amount or top up and try again.`,
                          "error"
                        );
                      } else {
                        showToast("Failed to send funds", "error");
                      }
                    } finally {
                      setDepositLoading(false);
                    }
                  }}
                >
                  {depositLoading ? "Sending..." : "Send from Wallet"}
                </Button>
              </div>
              {senderAddress && (
                <div className="text-xs text-gray-600 font-bold mt-1">
                  Your wallet: {senderAddress}
                  {senderBalance != null &&
                    ` • Balance: ${senderBalance.toFixed(4)} MATIC`}
                </div>
              )}
              <div className="text-xs text-gray-600 font-bold mt-2">
                Tip: Sending ~0.5 MATIC is typically enough to cover gas to
                create the Polymarket Safe.
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-3">
            {/* Export Private Key flow */}
            <div className="space-y-2 p-3 border-2 border-yellow-500 rounded-xl bg-yellow-50">
              <p className="text-sm font-bold text-yellow-800">
                Danger: Exporting your private key exposes your funds. Proceed
                only if you understand the risks.
              </p>

              {!showConfirm && (
                <Button
                  onClick={() => {
                    setShowConfirm(true);
                    setExportedKey(null);
                    setReveal(false);
                    setConfirmText("");
                  }}
                  variant="outline"
                  className="w-full justify-start rounded-xl border-2 border-black font-bold bg-transparent shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                >
                  Export Private Key
                </Button>
              )}

              {showConfirm && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-700">
                    Type <span className="font-bold">EXPORT</span> to confirm
                    you understand. Then click Confirm.
                  </p>
                  <input
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="Type EXPORT"
                    className="w-full rounded-md border-2 border-black px-3 py-2 text-sm"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={async () => {
                        if (!privyUser?.id) {
                          window.alert("Not authenticated");
                          return;
                        }
                        if (confirmText !== "EXPORT") return;
                        setExporting(true);
                        setExportedKey(null);
                        try {
                          const res = await fetch("/api/wallet/export", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ privyId: privyUser.id }),
                          });
                          if (!res.ok) {
                            const txt = await res.text();
                            throw new Error(txt);
                          }
                          const data = await res.json();
                          if (data?.privateKey) {
                            setExportedKey(data.privateKey);
                            setReveal(false);
                          }
                        } catch (e: any) {
                          console.error(e);
                          window.alert("Failed to export private key");
                        } finally {
                          setExporting(false);
                        }
                      }}
                      disabled={confirmText !== "EXPORT" || exporting}
                      variant="outline"
                      className="rounded-xl border-2 border-black font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    >
                      {exporting ? "Exporting..." : "Confirm"}
                    </Button>
                    <Button
                      onClick={() => {
                        setShowConfirm(false);
                        setConfirmText("");
                        setExportedKey(null);
                        setReveal(false);
                      }}
                      variant="outline"
                      className="rounded-xl border-2 border-black font-bold bg-transparent shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    >
                      Cancel
                    </Button>
                  </div>

                  {exportedKey && (
                    <div className="space-y-2 mt-2">
                      <div className="text-xs font-bold">Your Private Key</div>
                      <div className="flex gap-2">
                        <input
                          type={reveal ? "text" : "password"}
                          value={exportedKey}
                          readOnly
                          className="flex-1 rounded-md border-2 border-black px-3 py-2 text-sm"
                        />
                        <Button
                          onClick={() => setReveal((v) => !v)}
                          variant="outline"
                          className="border-2 border-black font-bold"
                        >
                          {reveal ? "Hide" : "Show"}
                        </Button>
                        <Button
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(exportedKey);
                              window.alert("Copied to clipboard");
                            } catch {
                              window.alert("Copy failed");
                            }
                          }}
                          variant="outline"
                          className="border-2 border-black font-bold"
                        >
                          Copy
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button
              onClick={() => {
                window.location.href = "/deposit";
              }}
              variant="outline"
              className="w-full justify-start rounded-xl border-2 border-black font-bold bg-transparent shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              <DollarSign className="h-4 w-4 mr-2" />
              Deposit Funds
            </Button>

            <Button
              onClick={() => {
                logout();
                onClose();
              }}
              variant="outline"
              className="w-full justify-start rounded-xl border-2 border-black font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start rounded-xl border-2 border-red-500 font-bold text-red-600 hover:bg-red-50 bg-transparent shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
