"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useWallets } from "@privy-io/react-auth";
import { Loader2 } from "lucide-react";

interface CopyTradingSetupProps {
  traderAddress: string;
  traderName: string;
  onSetupComplete?: () => void;
}

/**
 * Copy Trading Setup Component
 * Handles the setup flow for copy trading:
 * 1. Check if user has L2 keys
 * 2. Derive L2 keys if needed
 * 3. Configure copy trading (budget, allocation)
 * 4. Start copy trading
 */
export function CopyTradingSetup({
  traderAddress,
  traderName,
  onSetupComplete,
}: CopyTradingSetupProps) {
  const { wallets } = useWallets();
  const [step, setStep] = useState<"check" | "setup" | "configure" | "active">("check");
  const [loading, setLoading] = useState(false);
  const [hasL2Keys, setHasL2Keys] = useState(false);
  const [budget, setBudget] = useState("100");
  const [allocation, setAllocation] = useState("10");
  const [error, setError] = useState("");
  const [funderAddress, setFunderAddress] = useState("");

  const userAddress = wallets[0]?.address;

  // Check if user has L2 keys on mount
  useEffect(() => {
    checkL2Keys();
  }, [userAddress]);

  const checkL2Keys = async () => {
    if (!userAddress) return;

    try {
      const response = await fetch(`/api/polymarket/keys?userAddress=${userAddress}`);
      const data = await response.json();

      if (data.hasCredentials) {
        setHasL2Keys(true);
        setStep("configure");
      } else {
        setStep("setup");
      }
    } catch (error) {
      console.error("Error checking L2 keys:", error);
      setStep("setup");
    }
  };

  const handleSetupL2Keys = async () => {
    if (!userAddress) {
      setError("Please connect your wallet first");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // For now, we'll use a test private key
      // In production, this should request an EIP-712 signature from the user's wallet
      const testPrivateKey = prompt(
        "Enter your private key (TEST ONLY - for production, this will use wallet signatures):"
      );

      if (!testPrivateKey) {
        setLoading(false);
        return;
      }

      const response = await fetch("/api/polymarket/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userAddress,
          privateKey: testPrivateKey,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setHasL2Keys(true);
        setFunderAddress(data.funderAddress);
        setStep("configure");
        alert(`✅ Setup complete!\n\nFunder address: ${data.funderAddress}`);
      } else {
        setError(data.error || "Failed to setup L2 keys");
      }
    } catch (error: any) {
      setError(error.message || "Failed to setup L2 keys");
    } finally {
      setLoading(false);
    }
  };

  const handleStartCopyTrading = async () => {
    if (!userAddress) {
      setError("Please connect your wallet first");
      return;
    }

    if (!budget || parseFloat(budget) <= 0) {
      setError("Please enter a valid budget");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Start copy trading via API
      const response = await fetch("/api/polymarket/copy-trade/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          traderAddress,
          userAddress,
          budget: parseFloat(budget),
          copyRatio: parseFloat(allocation) / 100,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setStep("active");
        alert(`✅ Copy trading started!\n\nYou're now copying ${traderName}'s trades.`);
        onSetupComplete?.();
      } else {
        setError(data.error || "Failed to start copy trading");
      }
    } catch (error: any) {
      setError(error.message || "Failed to start copy trading");
    } finally {
      setLoading(false);
    }
  };

  const handleStopCopyTrading = async () => {
    if (!userAddress) return;

    setLoading(true);

    try {
      const response = await fetch("/api/polymarket/copy-trade/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          traderAddress,
          userAddress,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setStep("configure");
        alert("Copy trading stopped");
      }
    } catch (error) {
      console.error("Error stopping copy trading:", error);
    } finally {
      setLoading(false);
    }
  };

  if (!userAddress) {
    return (
      <Card className="p-6 border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        <p className="text-center text-gray-600">
          Please connect your wallet to start copy trading
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-6 border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
      <h3 className="text-2xl font-black mb-4">Copy Trading Setup</h3>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border-2 border-red-500 rounded-xl">
          <p className="text-red-600 font-bold">{error}</p>
        </div>
      )}

      {/* Step 1: Setup L2 Keys */}
      {step === "setup" && (
        <div className="space-y-4">
          <p className="text-gray-600">
            To start copy trading, we need to set up your Polymarket account.
            This is a one-time setup.
          </p>

          <div className="p-4 bg-blue-50 border-2 border-blue-500 rounded-xl">
            <p className="font-bold mb-2">What happens:</p>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>We'll derive your Polymarket proxy (funder) address</li>
              <li>Generate L2 API credentials for trading</li>
              <li>Store credentials securely (encrypted)</li>
            </ul>
          </div>

          <Button
            onClick={handleSetupL2Keys}
            disabled={loading}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Setting up...
              </>
            ) : (
              "Setup Polymarket Account"
            )}
          </Button>
        </div>
      )}

      {/* Step 2: Configure Copy Trading */}
      {step === "configure" && (
        <div className="space-y-4">
          <p className="text-gray-600">
            Configure your copy trading settings for {traderName}
          </p>

          {funderAddress && (
            <div className="p-4 bg-green-50 border-2 border-green-500 rounded-xl">
              <p className="font-bold text-sm">Funder Address:</p>
              <p className="font-mono text-xs">{funderAddress}</p>
            </div>
          )}

          <div>
            <label className="block font-bold mb-2">Budget (USDC)</label>
            <Input
              type="number"
              placeholder="100"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="border-2 border-black rounded-xl"
            />
            <p className="text-sm text-gray-600 mt-1">
              Total amount to allocate for copying this trader
            </p>
          </div>

          <div>
            <label className="block font-bold mb-2">
              Allocation (% of trader's size)
            </label>
            <Input
              type="number"
              placeholder="10"
              value={allocation}
              onChange={(e) => setAllocation(e.target.value)}
              className="border-2 border-black rounded-xl"
            />
            <p className="text-sm text-gray-600 mt-1">
              If trader buys 1000 shares, you'll buy {allocation}% = {(1000 * parseFloat(allocation || "0")) / 100} shares
            </p>
          </div>

          <Button
            onClick={handleStartCopyTrading}
            disabled={loading}
            className="w-full bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Starting...
              </>
            ) : (
              "Start Copy Trading"
            )}
          </Button>
        </div>
      )}

      {/* Step 3: Active Copy Trading */}
      {step === "active" && (
        <div className="space-y-4">
          <div className="p-4 bg-green-50 border-2 border-green-500 rounded-xl">
            <p className="font-bold text-green-600">✅ Copy Trading Active</p>
            <p className="text-sm mt-2">
              You're now copying {traderName}'s trades with a ${budget} budget
              and {allocation}% allocation.
            </p>
          </div>

          <div className="p-4 bg-blue-50 border-2 border-blue-500 rounded-xl">
            <p className="font-bold mb-2">How it works:</p>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>System polls for new trades every 1 second</li>
              <li>When {traderName} places a trade, it's automatically copied</li>
              <li>Orders are validated and placed on Polymarket</li>
              <li>You can view your positions on Polymarket</li>
            </ul>
          </div>

          <Button
            onClick={handleStopCopyTrading}
            disabled={loading}
            className="w-full bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Stopping...
              </>
            ) : (
              "Stop Copy Trading"
            )}
          </Button>
        </div>
      )}
    </Card>
  );
}

