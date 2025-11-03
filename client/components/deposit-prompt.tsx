"use client";
import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { X } from "lucide-react";

type Props = {
  onClose: () => void;
  depositTarget: `0x${string}` | undefined;
};

export default function DepositPrompt({ onClose, depositTarget }: Props) {
  const [amount, setAmount] = useState<number>(250);
  const [busy, setBusy] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  // Prevent body scroll when modal is open
  useEffect(() => {
    document.body.classList.add("modal-open");
    return () => {
      document.body.classList.remove("modal-open");
    };
  }, []);

  // Handle outside click to close modal
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

  // Handle escape key to close modal
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  const openMoonPay = async () => {
    if (!depositTarget) return;
    try {
      setBusy(true);
      const { data } = await axios.get("/api/moonpay/sign", {
        params: {
          walletAddress: depositTarget,
          baseCurrencyCode: "USDC",
          baseCurrencyAmount: amount,
          fiatCurrency: "USD",
        },
      });
      window.open(data.url, "_blank", "noopener,noreferrer");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0  z-[9999] flex items-center justify-center bg-black/60  p-4">
      <div
        ref={modalRef}
        className="bg-white  border-4 border-black rounded-2xl shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] p-8 w-full max-w-lg relative animate-in zoom-in-95 duration-200"
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute -top-3 -right-3 w-8 h-8 bg-red-500 border-2 border-black rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
        >
          <X className="h-4 w-4 text-white" />
        </button>

        <div className="text-center mb-8">
          <div className="text-6xl mb-4">💰</div>
          <h3 className="text-2xl font-black mb-3">Add Funds</h3>
          <p className="text-base text-gray-600 font-bold">
            Choose an amount to deposit now. You can always deposit later.
          </p>
        </div>

        <div className="mb-8">
          <div className="flex gap-3 flex-wrap justify-center mb-6">
            {[100, 250, 500, 1000].map((v) => (
              <button
                key={v}
                className={`px-6 py-3 border-2 border-black rounded-lg font-bold transition-all text-lg ${
                  amount === v
                    ? "bg-black text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
                    : "bg-white text-black hover:bg-gray-50 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
                }`}
                onClick={() => setAmount(v)}
              >
                ${v}
              </button>
            ))}
          </div>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-black">
              $
            </span>
            <input
              type="number"
              min={10}
              className="w-full pl-10 pr-4 py-4 border-2 border-black rounded-lg font-bold text-center text-xl"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              placeholder="Enter amount"
            />
          </div>
        </div>

        <div className="space-y-4">
          <button
            disabled={!depositTarget || busy}
            onClick={openMoonPay}
            className="w-full px-6 py-4 border-2 border-black rounded-lg font-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 disabled:cursor-not-allowed transition-all text-lg"
          >
            {busy ? "Processing..." : `Deposit $${amount} via MoonPay`}
          </button>
          <button
            onClick={() => {
              window.location.href = "/deposit";
            }}
            className="w-full px-6 py-4 border-2 border-black rounded-lg font-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all text-lg"
          >
            View Full Deposit Options
          </button>
        </div>
      </div>
    </div>
  );
}
