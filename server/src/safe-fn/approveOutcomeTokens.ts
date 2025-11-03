import { ethers } from "ethers";
import { config as dotenvConfig } from "dotenv";
import { resolve } from "path";

import { safeAbi } from "./abis/safeAbi";
import { CONDITIONAL_TOKENS_FRAMEWORK_ADDRESS } from "./constants";
import { encodeErc1155Approve } from "./encode";
import { signAndExecuteSafeTransaction } from "./helper";
import { OperationType, SafeTransaction } from "./types";

dotenvConfig({ path: resolve(__dirname, "../../.env") });

export async function approveOutcomeTokens(
  privateKey: string,
  safeAddress: string,
  spender: string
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

  // Approves a spender for an ERC1155 token on the Safe
  const safeTxn: SafeTransaction = {
    to: CONDITIONAL_TOKENS_FRAMEWORK_ADDRESS,
    operation: OperationType.Call,
    data: encodeErc1155Approve(spender, true),
    value: "0",
  };

  const txn = await signAndExecuteSafeTransaction(wallet, safe, safeTxn, {
    gasPrice: 200000000000,
  });

  console.log(`Txn hash: ${txn.hash}`);
  await txn.wait();

  console.log(`Done!`);
}
