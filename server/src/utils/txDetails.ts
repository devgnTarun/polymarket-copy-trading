import axios from "axios";
import { ethers } from "ethers";

const INFURA_RPC =
  "https://polygon-mainnet.infura.io/v3/082ca91a34c549508e909cc3a3f70bf1";

// ERC1155 and ERC721 standard events
const ERC1155_INTERFACE = new ethers.utils.Interface([
  "event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)",
  "event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values)",
]);
const ERC721_INTERFACE = new ethers.utils.Interface([
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
]);

const CTF_EXCHANGE_ABI = new ethers.utils.Interface([
  "function matchOrders(tuple(address maker,address taker,address collateral,address outcomeToken,uint256 amount,uint256 price,bytes32 marketHash,uint256 salt,uint256 expiration,uint8 outcome,bytes signature) orderA, tuple(address maker,address taker,address collateral,address outcomeToken,uint256 amount,uint256 price,bytes32 marketHash,uint256 salt,uint256 expiration,uint8 outcome,bytes signature) orderB)",
]);

export async function getTransactionDetails(txHash: string) {
  try {
    // Fetch the transaction receipt via RPC
    const response = await axios.post(
      INFURA_RPC,
      {
        jsonrpc: "2.0",
        method: "eth_getTransactionReceipt",
        params: [txHash],
        id: 1,
      },
      { headers: { "Content-Type": "application/json" } }
    );

    const receipt = response.data?.result;
    if (!receipt) throw new Error("No transaction receipt found.");

    const logs = receipt.logs || [];
    const assetIds: string[] = [];

    for (const log of logs) {
      try {
        // Try decoding as ERC1155
        const parsed1155 = ERC1155_INTERFACE.parseLog(log);
        if (parsed1155.name === "TransferSingle") {
          const id = parsed1155.args.id.toString();
          assetIds.push(id);
        } else if (parsed1155.name === "TransferBatch") {
          const ids = parsed1155.args.ids.map((i: ethers.BigNumber) =>
            i.toString()
          );
          assetIds.push(...ids);
        }
      } catch {
        // Not ERC1155
      }

      try {
        // Try decoding as ERC721
        const parsed721 = ERC721_INTERFACE.parseLog(log);
        if (parsed721.name === "Transfer") {
          const id = parsed721.args.tokenId.toString();
          assetIds.push(id);
        }
      } catch {
        // Not ERC721
      }
    }

    // let decodedInput;
    // try {
    //   decodedInput = CTF_EXCHANGE_ABI.parseTransaction({ data: receipt.input });
    // } catch {
    //   decodedInput = null;
    // }
    // console.log("decodedInput", decodedInput);
    return {
      txHash,
      assetIds: [...new Set(assetIds)], // remove duplicates
      logsCount: logs.length,
    };
  } catch (err: any) {
    console.error("Error fetching transaction details:", err.message);
    return null;
  }
}
