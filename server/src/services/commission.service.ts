// Placeholder commission service: calculates 5% on winning amount and "sends" it

import { transferUsdc } from "../safe-fn/transferUsdc";

export interface CommissionInput {
  userEmail: string;
  userProxyAddress: string;
  traderProxyAddress: string;
  assetId: string;
  buyUsdTotal: number; // total USD spent on related BUYs
  sellUsdTotal: number; // total USD received on SELL
  sellOrderId?: string;
  tradeId?: string;
  soldAt?: Date;
  privateKey: string;
}

export interface CommissionResult {
  wonUsd: number;
  commissionUsd: number;
}

const roundToCents = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

// Fire-and-forget safe wrapper for sending commission later (no-op for now)
const sendCommission = async (
  _input: CommissionInput,
  _commissionUsd: number
): Promise<void> => {
  // TODO: implement real transfer. For now just log as placeholder.
  console.log(
    `💸 Commission placeholder: charge $${_commissionUsd.toFixed(2)} to ${
      _input.userProxyAddress
    } for asset ${_input.assetId}`
  );
};

// Main placeholder: compute user's profit and 5% commission. Does not throw.
export const calculateAndSendCommission = async (
  input: CommissionInput
): Promise<CommissionResult> => {
  try {
    const wonRaw = input.sellUsdTotal - input.buyUsdTotal;
    const wonUsd = wonRaw > 0 ? roundToCents(wonRaw) : 0;
    const commissionUsd = wonUsd > 0 ? roundToCents(wonUsd * 0.05) : 0;

    if (commissionUsd > 0) {
      console.log("wonUsd", wonUsd);
      console.log("commissionUsd", commissionUsd);

      await transferUsdc(
        input.privateKey,
        input.userProxyAddress,
        commissionUsd
      );
    }

    return { wonUsd, commissionUsd };
  } catch (err) {
    console.error("❌ Commission calculation error:", err);
    return { wonUsd: 0, commissionUsd: 0 };
  }
};
