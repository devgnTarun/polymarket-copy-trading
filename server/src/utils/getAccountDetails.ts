import { ethers } from "ethers";
import { ENV } from "../config/config";

export const getAccountDetails = async (
  privateKey: string
): Promise<any | null> => {
  try {
    const wallet = new ethers.Wallet(privateKey);
    const walletAddress = wallet.address;

    return {
      walletAddress,
    };
  } catch (error) {
    return {
      walletAddress: "",
    };
  }
};

// Legacy function for backward compatibility
export const getPublicKeys = async (privateKey: string) => {
  const accountDetails = await getAccountDetails(privateKey);

  return accountDetails?.walletAddress || null;
};

const RPC_URL = ENV.RPC_URL;
const USDC_CONTRACT_ADDRESS = ENV.USDC_CONTRACT_ADDRESS;

const USDC_ABI = ["function balanceOf(address owner) view returns (uint256)"];

const getMyBalance = async (address: string): Promise<number> => {
  const rpcProvider = new ethers.providers.InfuraProvider(137, RPC_URL);
  const usdcContract = new ethers.Contract(
    USDC_CONTRACT_ADDRESS,
    USDC_ABI,
    rpcProvider
  );
  const balance_usdc = await usdcContract.balanceOf(address);
  const balance_usdc_real = ethers.utils.formatUnits(balance_usdc, 6);
  return parseFloat(balance_usdc_real);
};

export default getMyBalance;
