"use client";

import type React from "react";

import { PrivyProvider } from "@privy-io/react-auth";
import { polygon } from "viem/chains";
import { AuthProvider } from "@/lib/auth/AuthProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID || ""}
      config={{
        loginMethods: ["google", "apple", "email"],
        embeddedWallets: {
          ethereum: {
            createOnLogin: "users-without-wallets",
          },
        },
        defaultChain: polygon,
        supportedChains: [polygon],
        appearance: {
          theme: "light",
          logo: undefined,
          landingHeader: "ZEITGEIST",
          loginMessage: "Sign in with email or socials to get started",
          showWalletLoginFirst: false,
          walletChainType: "ethereum-only", // Only Ethereum to avoid Solana warnings
          walletList: [
            "detected_wallets",
            "detected_ethereum_wallets",
            "metamask",
            "coinbase_wallet",
            "wallet_connect",
            "rainbow",
            "zerion",
            "okx_wallet",
            "rabby_wallet",
            "uniswap",
            "safe",
          ],
        },
      }}
    >
      <AuthProvider>{children}</AuthProvider>
    </PrivyProvider>
  );
}
