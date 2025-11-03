// Funder Address Resolver
// Resolves user's Polymarket proxy (funder) address
// For MetaMask users: Gnosis Safe proxy
// For email wallets: Custom proxy contract

import { ethers } from "ethers";
import axios from "axios";

// Polymarket proxy factory addresses on Polygon
const CONDITIONAL_TOKENS_ADDRESS = "0x4D97DCd97eC945f40cF65F87097ACe5EA0476045";
const PROXY_WALLET_REGISTRY = "0x0000000000000000000000000000000000000000"; // Placeholder - need actual address

// Polygon RPC endpoint
const POLYGON_RPC = "https://polygon-rpc.com";

export interface FunderInfo {
  address: string;
  type: "gnosis-safe" | "custom-proxy" | "eoa";
  isDeployed: boolean;
}

/**
 * Funder Address Resolver Service
 * Resolves the Polymarket proxy (funder) address for a user
 */
export class FunderResolver {
  private provider: ethers.providers.JsonRpcProvider;
  private cache: Map<string, FunderInfo> = new Map();

  constructor() {
    this.provider = new ethers.providers.JsonRpcProvider(POLYGON_RPC);
  }

  /**
   * Resolve funder address for a user
   * @param userAddress - User's EOA address
   * @returns Funder info including proxy address
   */
  async resolveFunder(userAddress: string): Promise<FunderInfo> {
    // Check cache
    const cached = this.cache.get(userAddress.toLowerCase());
    if (cached) {
      return cached;
    }

    try {
      // Method 1: Try to get from Polymarket API
      const apiResult = await this.getFunderFromAPI(userAddress);
      if (apiResult) {
        this.cache.set(userAddress.toLowerCase(), apiResult);
        return apiResult;
      }

      // Method 2: Compute deterministic proxy address
      const computedResult = await this.computeProxyAddress(userAddress);
      this.cache.set(userAddress.toLowerCase(), computedResult);
      return computedResult;
    } catch (error) {
      console.error("Error resolving funder address:", error);
      
      // Fallback: use EOA directly
      const fallback: FunderInfo = {
        address: userAddress,
        type: "eoa",
        isDeployed: true,
      };
      
      return fallback;
    }
  }

  /**
   * Get funder address from Polymarket API
   * @param userAddress - User's EOA address
   */
  private async getFunderFromAPI(userAddress: string): Promise<FunderInfo | null> {
    try {
      // Try to fetch user's proxy from Polymarket Data API
      const response = await axios.get(
        `https://data-api.polymarket.com/user/${userAddress}`,
        { timeout: 5000 }
      );

      if (response.data && response.data.proxyWallet) {
        const proxyAddress = response.data.proxyWallet;
        
        // Check if proxy is deployed
        const code = await this.provider.getCode(proxyAddress);
        const isDeployed = code !== "0x";

        return {
          address: proxyAddress,
          type: this.detectProxyType(proxyAddress),
          isDeployed,
        };
      }

      return null;
    } catch (error) {
      // API might not have this user's data
      return null;
    }
  }

  /**
   * Compute deterministic proxy address
   * Uses CREATE2 to predict the proxy address
   * @param userAddress - User's EOA address
   */
  private async computeProxyAddress(userAddress: string): Promise<FunderInfo> {
    try {
      // For Gnosis Safe proxies, the address is deterministic
      // This is a simplified version - actual implementation depends on Polymarket's proxy factory
      
      // Compute CREATE2 address
      // salt = keccak256(abi.encodePacked(userAddress))
      const salt = ethers.utils.keccak256(
        ethers.utils.defaultAbiCoder.encode(["address"], [userAddress])
      );

      // This is a placeholder - actual proxy factory address and init code needed
      // For now, we'll use a simplified approach
      const proxyAddress = this.computeCreate2Address(
        CONDITIONAL_TOKENS_ADDRESS, // Factory address (placeholder)
        salt,
        "0x" // Init code hash (placeholder)
      );

      // Check if proxy is deployed
      const code = await this.provider.getCode(proxyAddress);
      const isDeployed = code !== "0x";

      return {
        address: proxyAddress,
        type: "gnosis-safe",
        isDeployed,
      };
    } catch (error) {
      console.error("Error computing proxy address:", error);
      
      // Fallback to EOA
      return {
        address: userAddress,
        type: "eoa",
        isDeployed: true,
      };
    }
  }

  /**
   * Compute CREATE2 address
   * @param factory - Factory contract address
   * @param salt - Salt for CREATE2
   * @param initCodeHash - Hash of initialization code
   */
  private computeCreate2Address(
    factory: string,
    salt: string,
    initCodeHash: string
  ): string {
    // CREATE2 address = keccak256(0xff ++ factory ++ salt ++ initCodeHash)[12:]
    const create2Input = ethers.utils.concat([
      "0xff",
      factory,
      salt,
      initCodeHash,
    ]);

    const hash = ethers.utils.keccak256(create2Input);
    return ethers.utils.getAddress("0x" + hash.slice(-40));
  }

  /**
   * Detect proxy type based on contract code
   * @param proxyAddress - Proxy contract address
   */
  private detectProxyType(proxyAddress: string): "gnosis-safe" | "custom-proxy" | "eoa" {
    // This is a simplified detection
    // In production, you'd check the contract code or interface
    
    // For now, assume Gnosis Safe for most proxies
    return "gnosis-safe";
  }

  /**
   * Check if a proxy is deployed
   * @param proxyAddress - Proxy address to check
   */
  async isProxyDeployed(proxyAddress: string): Promise<boolean> {
    try {
      const code = await this.provider.getCode(proxyAddress);
      return code !== "0x";
    } catch (error) {
      console.error("Error checking proxy deployment:", error);
      return false;
    }
  }

  /**
   * Get proxy balance (USDC)
   * @param proxyAddress - Proxy address
   */
  async getProxyBalance(proxyAddress: string): Promise<number> {
    try {
      // USDC contract on Polygon
      const USDC_ADDRESS = "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174";
      
      const usdcContract = new ethers.Contract(
        USDC_ADDRESS,
        ["function balanceOf(address) view returns (uint256)"],
        this.provider
      );

      const balance = await usdcContract.balanceOf(proxyAddress);
      
      // USDC has 6 decimals
      return parseFloat(ethers.utils.formatUnits(balance, 6));
    } catch (error) {
      console.error("Error getting proxy balance:", error);
      return 0;
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}

// Singleton instance
export const funderResolver = new FunderResolver();

