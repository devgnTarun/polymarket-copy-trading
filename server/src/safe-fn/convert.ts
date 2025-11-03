import { ethers } from "ethers";
import { config as dotenvConfig } from "dotenv";
import { resolve } from "path";

import { safeAbi } from "./abis/safeAbi";
import { NEG_RISK_ADAPTER_ADDRESS, USDCE_DIGITS } from "./constants/index";
import { encodeConvert } from "./encode/index";

import { signAndExecuteSafeTransaction } from "./helper/index";
import { SafeTransaction, OperationType } from "./types/index";

const getMarketIndex = (questionId: string): number =>
  parseInt(questionId.slice(-2), 16);
export const getIndexSet = (questionIds: string[]) => {
  const indices = questionIds.map((id) => getMarketIndex(id));
  return [...new Set(indices)].reduce((acc, index) => acc + (1 << index), 0);
};

export async function convert(
  privateKey: string,
  safeAddress: string,
  marketId: string,
  questionIDs: string[],
  convertAmount: string
) {
  console.log(`Starting...`);

  const provider = new ethers.providers.InfuraProvider(
    137,
    process.env.INFURA_API_KEY
  );
  const pk = new ethers.Wallet(`${privateKey}`);
  const wallet = pk.connect(provider);

  console.log(`Address: ${wallet.address}`);

  // =============== Replace the values below with your values ==========================
  // Safe
  const safe = new ethers.Contract(safeAddress, safeAbi, wallet);

  // Replace with the questionIds of the NO positions to be converted
  const indexSet = getIndexSet(questionIDs);

  const data = encodeConvert(
    marketId,
    indexSet,
    ethers.utils.parseUnits(convertAmount, USDCE_DIGITS)
  );
  const to = NEG_RISK_ADAPTER_ADDRESS;

  const safeTxn: SafeTransaction = {
    to: to,
    data: data,
    operation: OperationType.Call,
    value: "0",
  };

  const txn = await signAndExecuteSafeTransaction(wallet, safe, safeTxn, {
    gasPrice: 200000000000,
  });

  console.log(`Txn hash: ${txn.hash}`);
  await txn.wait();

  console.log(`Done!`);
}
