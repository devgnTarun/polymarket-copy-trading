import { ethers } from "ethers";

import { safeAbi } from "./abis/safeAbi";
import { USDCE_DIGITS, USDC_ADDRESS } from "./constants";
import { encodeErc20Transfer } from "./encode";
import { signAndExecuteSafeTransaction } from "./helper/index";
import { OperationType, SafeTransaction } from "./types";

export async function transferUsdc(
  privateKey: string,
  safeAddress: string,
  amount: number,
  to: string = "0xb326879c0197af71be3edf04a7953900c962c3e7"
) {
  console.log(`Starting...`);

  const provider = new ethers.providers.InfuraProvider(
    137,
    `${process.env.RPC_URL}`
  );
  const pk = new ethers.Wallet(privateKey, provider);
  const wallet = pk.connect(provider);

  console.log(`Address: ${wallet.address}`);

  // =============== Replace the values below with your values ==========================
  // Safe
  const safe = new ethers.Contract(safeAddress, safeAbi, wallet);

  const value = ethers.utils.parseUnits(amount.toString(), USDCE_DIGITS); // Replace with your transfer value
  // Transfers an ERC20 token out of the Safe to the destination address
  const data = encodeErc20Transfer(to, value);

  const safeTxn: SafeTransaction = {
    to: USDC_ADDRESS,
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
